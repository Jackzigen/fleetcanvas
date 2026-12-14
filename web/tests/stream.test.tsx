import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TopToolbar } from '../src/components/TopToolbar';
import { buildLocalDemoSnapshot } from '../src/demo/local-demo';
import { useFleetStream, type UseFleetStreamResult } from '../src/hooks/useFleetStream';
import type { CollabSnapshot } from '../src/types';

class MockWebSocket {
  static instances: MockWebSocket[] = [];
  url: string;
  onopen: (() => void) | null = null;
  onmessage: ((ev: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  close() {
    this.closed = true;
  }
}

class MockEventSource {
  static instances: MockEventSource[] = [];
  url: string;
  listeners = new Map<string, Array<(ev: { data: string }) => void>>();
  onerror: (() => void) | null = null;
  closed = false;

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string, fn: (ev: { data: string }) => void) {
    const list = this.listeners.get(type) ?? [];
    list.push(fn);
    this.listeners.set(type, list);
  }

  emit(type: string, data: string) {
    for (const fn of this.listeners.get(type) ?? []) {
      fn({ data });
    }
  }

  close() {
    this.closed = true;
  }
}

function makeSnapshot(version: number, bootId = 'boot-A', mode: CollabSnapshot['mode'] = 'watch'): CollabSnapshot {
  const base = buildLocalDemoSnapshot({
    elapsedSec: 12,
    durationSec: 30,
    paused: false,
    agentCount: 5,
    approvedIds: new Set()
  });
  return {
    ...base,
    version,
    bootId,
    mode
  };
}

let latestStream: UseFleetStreamResult | null = null;

function StreamHarness() {
  const stream = useFleetStream();
  latestStream = stream;
  return (
    <div>
      <span data-testid="conn">{stream.connection}</span>
      <span data-testid="ver">{stream.snapshot.version}</span>
      <span data-testid="boot">{stream.snapshot.bootId ?? ''}</span>
    </div>
  );
}

describe('useFleetStream — WS/HTTP 竞态、断连退避、SSE 回退与运行时校验回归测试', () => {
  const origWs = globalThis.WebSocket;
  const origEs = globalThis.EventSource;
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    latestStream = null;
    MockWebSocket.instances = [];
    MockEventSource.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket as unknown as typeof WebSocket);
    vi.stubGlobal('EventSource', MockEventSource as unknown as typeof EventSource);
    window.history.replaceState({}, '', '/?bridge=https://evil.example');
  });

  afterEach(() => {
    latestStream = null;
    document.querySelectorAll('meta[name="fleetcanvas-token"]').forEach((el) => el.remove());
    vi.useRealTimers();
    vi.stubGlobal('WebSocket', origWs);
    vi.stubGlobal('EventSource', origEs);
    vi.stubGlobal('fetch', origFetch);
    window.history.replaceState({}, '', '/');
  });

  it('Blocker 4 & Should-fix 1 & 9: 忽略恶意 ?bridge=、拒绝迟到 HTTP 旧版本、拒绝畸形帧并支持服务重启', async () => {
    let resolveLateHttp!: (snap: CollabSnapshot) => void;
    const lateHttpPromise = new Promise<CollabSnapshot>((resolve) => {
      resolveLateHttp = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/api/session')) {
          return { ok: true, json: async () => ({ ok: true, token: 'tok-1' }) };
        }
        if (url.endsWith('/api/snapshot')) {
          const data = await lateHttpPromise;
          return { ok: true, json: async () => data };
        }
        return { ok: false, json: async () => ({}) };
      })
    );

    render(<StreamHarness />);

    expect(MockWebSocket.instances).toHaveLength(1);
    // Blocker 4: `?bridge=https://evil.example` MUST be ignored; connects only to same-origin
    expect(MockWebSocket.instances[0]?.url).not.toContain('evil.example');
    expect(MockWebSocket.instances[0]?.url).toContain('/ws');

    // WS receives version 42 first
    act(() => {
      MockWebSocket.instances[0]?.onopen?.();
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(42, 'boot-A') })
      });
    });
    expect(screen.getByTestId('ver').textContent).toBe('42');
    expect(screen.getByTestId('conn').textContent).toBe('ws');

    // Late HTTP snapshot v41 resolves AFTER WS v42 -> MUST NOT overwrite v42!
    await act(async () => {
      resolveLateHttp(makeSnapshot(41, 'boot-A'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('ver').textContent).toBe('42');

    // Should-fix 9: malformed WS payload MUST be rejected without crashing, preserving v42
    act(() => {
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: { version: 99, broken: true } })
      });
    });
    expect(screen.getByTestId('ver').textContent).toBe('42');

    // Bridge restarts with new bootId and version 1 -> MUST be accepted!
    act(() => {
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(1, 'boot-B') })
      });
    });
    expect(screen.getByTestId('ver').textContent).toBe('1');
    expect(screen.getByTestId('boot').textContent).toBe('boot-B');
  });

  it('Should-fix 1: WS 打开后未收到快照即连续关闭时，退避递增并可靠降级至 SSE', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, json: async () => ({}) }))
    );

    render(<StreamHarness />);

    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockEventSource.instances).toHaveLength(0);

    // Attempt 1: opens then closes immediately without delivering a snapshot
    act(() => {
      MockWebSocket.instances[0]?.onopen?.();
      MockWebSocket.instances[0]?.onclose?.();
    });
    expect(MockEventSource.instances).toHaveLength(0);

    // Advance 800ms backoff -> Attempt 2 opens
    await act(async () => {
      vi.advanceTimersByTime(800);
    });
    expect(MockWebSocket.instances).toHaveLength(2);

    // Attempt 2: opens then closes immediately without snapshot -> wsFailureCount=2 -> falls back to SSE!
    act(() => {
      MockWebSocket.instances[1]?.onopen?.();
      MockWebSocket.instances[1]?.onclose?.();
    });
    expect(MockEventSource.instances).toHaveLength(1);

    // SSE delivers valid snapshot -> connection switches to sse
    act(() => {
      MockEventSource.instances[0]?.emit('snapshot', JSON.stringify(makeSnapshot(5, 'boot-sse')));
    });
    expect(screen.getByTestId('conn').textContent).toBe('sse');
    expect(screen.getByTestId('ver').textContent).toBe('5');
  });

  it('Nit 5: TopToolbar 区分 Bridge 连接状态与 Orca sourceHealth 降级/未就绪状态', async () => {
    const snap = makeSnapshot(10, 'boot-A', 'watch');
    snap.sourceHealth.cli.status = 'unavailable';

    render(
      <TopToolbar
        snapshot={snap}
        connection="ws"
        demoPaused={false}
        demoAgentCount={5}
        onToggleDemoPause={() => {}}
        onRestartDemo={() => {}}
        onSetDemoAgentCount={() => {}}
        onFitView={() => {}}
        onSwitchToLocalDemo={() => {}}
      />
    );

    await waitFor(() => {
      expect(screen.getByText('桥接已连 · Orca 未就绪 (WS)')).toBeInTheDocument();
    });
  });

  it('回归 1: Bridge 重启（bootId 变化）后忽略旧页面 meta 授权，强制重新拉取 /api/session 且终端跳转成功', async () => {
    const staleMeta = document.createElement('meta');
    staleMeta.setAttribute('name', 'fleetcanvas-token');
    staleMeta.setAttribute('content', 'tok-boot-A-stale');
    document.head.appendChild(staleMeta);

    let sessionFetchCount = 0;
    const focusTokensUsed: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/session')) {
          sessionFetchCount += 1;
          return { ok: true, status: 200, json: async () => ({ ok: true, token: 'tok-boot-B-fresh' }) };
        }
        if (url.endsWith('/api/snapshot')) {
          return { ok: true, status: 200, json: async () => makeSnapshot(10, 'boot-A') };
        }
        if (url.endsWith('/api/focus')) {
          const headers = (init?.headers ?? {}) as Record<string, string>;
          const tok = headers['X-FleetCanvas-Token'] ?? '';
          focusTokensUsed.push(tok);
          if (tok === 'tok-boot-B-fresh') {
            return { ok: true, status: 200, json: async () => ({ focused: true, via: 'terminal.focus' }) };
          }
          return { ok: false, status: 401, json: async () => ({ ok: false, error: '无效会话令牌' }) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      })
    );

    render(<StreamHarness />);

    // Initial boot-A snapshot uses embedded meta token without unnecessary /api/session fetch
    act(() => {
      MockWebSocket.instances[0]?.onopen?.();
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(12, 'boot-A') })
      });
    });
    expect(screen.getByTestId('boot').textContent).toBe('boot-A');
    expect(sessionFetchCount).toBe(0);

    // Bridge restarts with boot-B -> MUST ignore stale <meta> and re-fetch /api/session!
    await act(async () => {
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(1, 'boot-B') })
      });
      await Promise.resolve();
    });

    expect(screen.getByTestId('boot').textContent).toBe('boot-B');
    expect(screen.getByTestId('ver').textContent).toBe('1');
    expect(sessionFetchCount).toBe(1);

    // Focus request after restart MUST use freshly fetched token and succeed without page reload
    const result = await latestStream!.focusTarget('wt-1', 'term-1');
    expect(result).toEqual({ focused: true, via: 'terminal.focus' });
    expect(focusTokensUsed).toEqual(['tok-boot-B-fresh']);
  });

  it('回归 1 (401 自愈): HTTP 401 时清除旧授权、重新请求 /api/session 并自动重试一次', async () => {
    const staleMeta = document.createElement('meta');
    staleMeta.setAttribute('name', 'fleetcanvas-token');
    staleMeta.setAttribute('content', 'tok-expired');
    document.head.appendChild(staleMeta);

    let activeServerToken = 'tok-rotated';
    let sessionFetchCount = 0;
    const focusTokensUsed: string[] = [];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL, init?: RequestInit) => {
        const url = String(input);
        if (url.endsWith('/api/session')) {
          sessionFetchCount += 1;
          return { ok: true, status: 200, json: async () => ({ ok: true, token: activeServerToken }) };
        }
        if (url.endsWith('/api/snapshot')) {
          return { ok: false, status: 503, json: async () => ({}) };
        }
        if (url.endsWith('/api/focus')) {
          const headers = (init?.headers ?? {}) as Record<string, string>;
          const tok = headers['X-FleetCanvas-Token'] ?? '';
          focusTokensUsed.push(tok);
          if (tok === activeServerToken) {
            return { ok: true, status: 200, json: async () => ({ focused: true, via: 'workspace.open' }) };
          }
          return { ok: false, status: 401, json: async () => ({ ok: false, error: '令牌已失效' }) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      })
    );

    render(<StreamHarness />);

    // First focus uses stale meta token -> 401 -> refreshes /api/session -> retries once and succeeds!
    const firstResult = await latestStream!.focusTarget('wt-1', 'term-1');
    expect(firstResult).toEqual({ focused: true, via: 'workspace.open' });
    expect(sessionFetchCount).toBe(1);
    expect(focusTokensUsed).toEqual(['tok-expired', 'tok-rotated']);

    // Second focus reuses refreshed token directly without hitting 401 or re-fetching /api/session
    const secondResult = await latestStream!.focusTarget('wt-1', 'term-2');
    expect(secondResult).toEqual({ focused: true, via: 'workspace.open' });
    expect(sessionFetchCount).toBe(1);
    expect(focusTokensUsed).toEqual(['tok-expired', 'tok-rotated', 'tok-rotated']);

    // If 401 persists even after refresh, stop cleanly after a single retry (no infinite loop)
    activeServerToken = 'tok-mismatch';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/api/session')) {
          sessionFetchCount += 1;
          return { ok: true, status: 200, json: async () => ({ ok: true, token: 'tok-still-bad' }) };
        }
        if (url.endsWith('/api/focus')) {
          return { ok: false, status: 401, json: async () => ({ ok: false, error: '始终拒绝' }) };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      })
    );
    const failedResult = await latestStream!.focusTarget('wt-1', 'term-3');
    expect(failedResult.focused).toBe(false);
    expect(sessionFetchCount).toBe(2);
  });

  it('回归 4: 跨服务重启时迟到旧 HTTP 快照（旧实例 v42）不得覆盖新实例 WS 快照（v1）', async () => {
    let resolveLateOldHttp!: (snap: CollabSnapshot) => void;
    const lateOldHttpPromise = new Promise<CollabSnapshot>((resolve) => {
      resolveLateOldHttp = resolve;
    });

    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string | URL) => {
        const url = String(input);
        if (url.endsWith('/api/session')) {
          return { ok: true, status: 200, json: async () => ({ ok: true, token: 'tok-B' }) };
        }
        if (url.endsWith('/api/snapshot')) {
          const snap = await lateOldHttpPromise;
          return { ok: true, status: 200, json: async () => snap };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      })
    );

    render(<StreamHarness />);

    // New Bridge instance (boot-B, v1) delivers WS snapshot FIRST while old HTTP (boot-A, v42) is still in flight
    act(() => {
      MockWebSocket.instances[0]?.onopen?.();
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(1, 'boot-B') })
      });
    });
    expect(screen.getByTestId('boot').textContent).toBe('boot-B');
    expect(screen.getByTestId('ver').textContent).toBe('1');

    // Late HTTP snapshot from old Bridge instance (boot-A, v42 > v1) resolves AFTER WS -> MUST be rejected!
    await act(async () => {
      resolveLateOldHttp(makeSnapshot(42, 'boot-A'));
      await Promise.resolve();
    });
    expect(screen.getByTestId('boot').textContent).toBe('boot-B');
    expect(screen.getByTestId('ver').textContent).toBe('1');

    // Version comparison operates within boot-B baseline: v2 accepted, out-of-order v1 rejected
    act(() => {
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(2, 'boot-B') })
      });
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(1, 'boot-B') })
      });
    });
    expect(screen.getByTestId('boot').textContent).toBe('boot-B');
    expect(screen.getByTestId('ver').textContent).toBe('2');

    // Restart to boot-C (v1) resets baseline -> superseded boot-B (v99) cannot overwrite boot-C (v1)
    act(() => {
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(1, 'boot-C') })
      });
      MockWebSocket.instances[0]?.onmessage?.({
        data: JSON.stringify({ type: 'snapshot', payload: makeSnapshot(99, 'boot-B') })
      });
    });
    expect(screen.getByTestId('boot').textContent).toBe('boot-C');
    expect(screen.getByTestId('ver').textContent).toBe('1');
  });
});
