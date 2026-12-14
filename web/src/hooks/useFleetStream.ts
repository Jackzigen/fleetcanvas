import { useCallback, useEffect, useRef, useState } from 'react';
import { buildLocalDemoSnapshot, type LocalDemoState } from '../demo/local-demo';
import type { CollabSnapshot } from '../types';

export type ConnectionKind = 'ws' | 'sse' | 'local-demo' | 'reconnecting';

export interface FocusActionResult {
  focused: boolean;
  via: string;
  reason?: string;
}

export interface UseFleetStreamResult {
  snapshot: CollabSnapshot;
  connection: ConnectionKind;
  demoPaused: boolean;
  demoAgentCount: 5 | 10;
  focusTarget: (workspaceId: string | null, terminalId: string | null) => Promise<FocusActionResult>;
  toggleDemoPause: () => void;
  restartDemo: () => void;
  setDemoAgentCount: (count: 5 | 10) => void;
  approveDemoGate: (agentId: string) => void;
  switchToLocalDemo: () => void;
}

function isStaticDemoRequested(): boolean {
  if (typeof window === 'undefined') return true;
  const params = new URLSearchParams(window.location.search);
  if (params.get('demo') === '1' || params.get('demo') === 'true') return true;
  if (import.meta.env.VITE_DEMO_ONLY === 'true') return true;
  return false;
}

function resolveBridgeOrigin(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:4321';
  const params = new URLSearchParams(window.location.search);
  const override = params.get('bridge');
  if (override) return override.replace(/\/+$/, '');
  return window.location.origin;
}

/**
 * Connects the Figma canvas to local FleetCanvas Bridge via WebSocket (with auto-reconnect
 * & SSE fallback), or runs the zero-backend static Demo Engine when `?demo=1` is active.
 */
export function useFleetStream(): UseFleetStreamResult {
  const staticOnly = isStaticDemoRequested();

  const localDemoRef = useRef<LocalDemoState>({
    elapsedSec: 0,
    durationSec: 30,
    paused: false,
    agentCount: 5,
    approvedIds: new Set<string>()
  });

  const [useLocalDemo, setUseLocalDemo] = useState<boolean>(staticOnly);
  const [demoPaused, setDemoPaused] = useState<boolean>(false);
  const [demoAgentCount, setDemoAgentCountState] = useState<5 | 10>(5);
  const [connection, setConnection] = useState<ConnectionKind>(
    staticOnly ? 'local-demo' : 'reconnecting'
  );
  const [snapshot, setSnapshot] = useState<CollabSnapshot>(() =>
    buildLocalDemoSnapshot(localDemoRef.current)
  );

  // Local client-side 30s demo engine (pure static mode or offline fallback)
  useEffect(() => {
    if (!useLocalDemo) return;
    setConnection('local-demo');
    setSnapshot(buildLocalDemoSnapshot(localDemoRef.current));

    const timer = window.setInterval(() => {
      if (localDemoRef.current.paused) return;
      localDemoRef.current.elapsedSec += 0.5;
      if (localDemoRef.current.elapsedSec >= localDemoRef.current.durationSec) {
        localDemoRef.current.elapsedSec = 0;
        localDemoRef.current.approvedIds.clear();
      }
      setSnapshot(buildLocalDemoSnapshot(localDemoRef.current));
    }, 500);

    return () => window.clearInterval(timer);
  }, [useLocalDemo]);

  // Live Bridge connection: WebSocket with exponential backoff + SSE fallback
  useEffect(() => {
    if (useLocalDemo) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let sse: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let wsFailureCount = 0;
    let backoffMs = 800;

    const origin = resolveBridgeOrigin();
    const wsUrl = `${origin.replace(/^http/, 'ws')}/ws`;
    const sseUrl = `${origin}/events`;

    const cleanupStreams = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
        ws = null;
      }
      if (sse) {
        sse.close();
        sse = null;
      }
    };

    const connectSse = () => {
      if (disposed || typeof EventSource === 'undefined') return;
      setConnection('reconnecting');
      sse = new EventSource(sseUrl);
      sse.addEventListener('snapshot', (ev: MessageEvent) => {
        if (disposed) return;
        try {
          const parsed = JSON.parse(String(ev.data)) as CollabSnapshot;
          setSnapshot(parsed);
          setConnection('sse');
          backoffMs = 800;
        } catch {
          // Ignore malformed SSE frame
        }
      });
      sse.onerror = () => {
        if (disposed) return;
        sse?.close();
        sse = null;
        setConnection('reconnecting');
        reconnectTimer = window.setTimeout(() => {
          connectWs();
        }, backoffMs);
        backoffMs = Math.min(backoffMs * 1.6, 8000);
      };
    };

    const connectWs = () => {
      if (disposed) return;
      setConnection('reconnecting');
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        connectSse();
        return;
      }

      ws.onopen = () => {
        if (disposed) return;
        wsFailureCount = 0;
        backoffMs = 800;
        setConnection('ws');
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: string;
            payload?: CollabSnapshot;
          };
          if (msg.type === 'snapshot' && msg.payload) {
            setSnapshot(msg.payload);
            setConnection('ws');
          }
        } catch {
          // Ignore malformed WS frame
        }
      };

      ws.onerror = () => {
        // Handled cleanly in onclose
      };

      ws.onclose = () => {
        if (disposed) return;
        ws = null;
        wsFailureCount += 1;
        setConnection('reconnecting');

        if (wsFailureCount >= 2) {
          connectSse();
        } else {
          reconnectTimer = window.setTimeout(() => {
            connectWs();
          }, backoffMs);
          backoffMs = Math.min(backoffMs * 1.6, 6000);
        }
      };
    };

    // Hydrate initial snapshot immediately over HTTP if reachable
    void fetch(`${origin}/api/snapshot`)
      .then((res) => (res.ok ? (res.json() as Promise<CollabSnapshot>) : null))
      .then((snap) => {
        if (!disposed && snap) {
          setSnapshot(snap);
        }
      })
      .catch(() => {
        // Bridge might still be starting; WS reconnect handles it
      });

    connectWs();

    return () => {
      disposed = true;
      cleanupStreams();
    };
  }, [useLocalDemo]);

  const postDemoControl = useCallback(
    async (body: Record<string, unknown>) => {
      const origin = resolveBridgeOrigin();
      await fetch(`${origin}/api/demo/control`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      }).catch(() => undefined);
    },
    []
  );

  const toggleDemoPause = useCallback(() => {
    setDemoPaused((prev) => {
      const next = !prev;
      if (useLocalDemo) {
        localDemoRef.current.paused = next;
      } else {
        void postDemoControl({ action: next ? 'pause' : 'resume' });
      }
      return next;
    });
  }, [useLocalDemo, postDemoControl]);

  const restartDemo = useCallback(() => {
    setDemoPaused(false);
    if (useLocalDemo) {
      localDemoRef.current.elapsedSec = 0;
      localDemoRef.current.paused = false;
      localDemoRef.current.approvedIds.clear();
      setSnapshot(buildLocalDemoSnapshot(localDemoRef.current));
    } else {
      void postDemoControl({ action: 'restart' });
    }
  }, [useLocalDemo, postDemoControl]);

  const setDemoAgentCount = useCallback(
    (count: 5 | 10) => {
      setDemoAgentCountState(count);
      setDemoPaused(false);
      if (useLocalDemo) {
        localDemoRef.current.agentCount = count;
        localDemoRef.current.elapsedSec = 0;
        localDemoRef.current.paused = false;
        localDemoRef.current.approvedIds.clear();
        setSnapshot(buildLocalDemoSnapshot(localDemoRef.current));
      } else {
        void postDemoControl({ action: 'setAgents', count });
      }
    },
    [useLocalDemo, postDemoControl]
  );

  const approveDemoGate = useCallback(
    (agentId: string) => {
      if (useLocalDemo) {
        localDemoRef.current.approvedIds.add(agentId);
        setSnapshot(buildLocalDemoSnapshot(localDemoRef.current));
      } else {
        void postDemoControl({ action: 'approve', agentId });
      }
    },
    [useLocalDemo, postDemoControl]
  );

  const focusTarget = useCallback(
    async (workspaceId: string | null, terminalId: string | null): Promise<FocusActionResult> => {
      if (useLocalDemo) {
        return {
          focused: true,
          via: 'local-demo',
          reason: '演示模式已将画布镜头平滑聚焦到该同事'
        };
      }
      try {
        const origin = resolveBridgeOrigin();
        const res = await fetch(`${origin}/api/focus`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workspaceId, terminalId })
        });
        if (!res.ok) {
          return { focused: false, via: 'none', reason: '本地桥接服务暂未响应跳转请求' };
        }
        return (await res.json()) as FocusActionResult;
      } catch {
        return { focused: false, via: 'none', reason: '无法连接本地桥接服务' };
      }
    },
    [useLocalDemo]
  );

  const switchToLocalDemo = useCallback(() => {
    setUseLocalDemo(true);
  }, []);

  return {
    snapshot,
    connection,
    demoPaused,
    demoAgentCount,
    focusTarget,
    toggleDemoPause,
    restartDemo,
    setDemoAgentCount,
    approveDemoGate,
    switchToLocalDemo
  };
}
