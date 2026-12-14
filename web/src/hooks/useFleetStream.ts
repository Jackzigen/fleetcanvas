import { useCallback, useEffect, useRef, useState } from 'react';
import { buildLocalDemoSnapshot, type LocalDemoState } from '../demo/local-demo';
import { isValidCollabSnapshot, type CollabSnapshot } from '../types';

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

/**
 * Strictly same-origin bridge endpoint (no arbitrary `?bridge=` override in v0.1.0).
 */
function resolveBridgeOrigin(): string {
  if (typeof window === 'undefined') return 'http://127.0.0.1:4321';
  return window.location.origin;
}

function readEmbeddedSessionToken(): string | null {
  if (typeof document === 'undefined') return null;
  const meta = document.querySelector('meta[name="fleetcanvas-token"]');
  const content = meta?.getAttribute('content')?.trim();
  return content ? content : null;
}

function parseFocusResult(raw: unknown): FocusActionResult {
  if (typeof raw === 'object' && raw !== null) {
    const rec = raw as Record<string, unknown>;
    if (typeof rec.focused === 'boolean' && typeof rec.via === 'string') {
      return {
        focused: rec.focused,
        via: rec.via,
        reason: typeof rec.reason === 'string' ? rec.reason : undefined
      };
    }
  }
  return { focused: false, via: 'none', reason: '本地桥接服务返回了无法解析的跳转响应' };
}

/**
 * Connects the Figma canvas to local FleetCanvas Bridge via WebSocket (with auto-reconnect,
 * generation/version monotonicity guards, runtime schema validation & SSE fallback),
 * or runs the zero-backend static Demo Engine when `?demo=1` is active.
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

  const sessionTokenRef = useRef<string | null>(readEmbeddedSessionToken());

  const [useLocalDemo, setUseLocalDemo] = useState<boolean>(staticOnly);
  const [demoPaused, setDemoPaused] = useState<boolean>(false);
  const [demoAgentCount, setDemoAgentCountState] = useState<5 | 10>(5);
  const [connection, setConnection] = useState<ConnectionKind>(
    staticOnly ? 'local-demo' : 'reconnecting'
  );
  const [snapshot, setSnapshot] = useState<CollabSnapshot>(() =>
    buildLocalDemoSnapshot(localDemoRef.current)
  );

  const ensureSessionToken = useCallback(async (): Promise<string | null> => {
    if (sessionTokenRef.current) return sessionTokenRef.current;
    const embedded = readEmbeddedSessionToken();
    if (embedded) {
      sessionTokenRef.current = embedded;
      return embedded;
    }
    try {
      const origin = resolveBridgeOrigin();
      const res = await fetch(`${origin}/api/session`, { cache: 'no-store' });
      if (!res.ok) return null;
      const body: unknown = await res.json();
      if (
        typeof body === 'object' &&
        body !== null &&
        typeof (body as Record<string, unknown>).token === 'string'
      ) {
        const tok = ((body as Record<string, unknown>).token as string).trim();
        if (tok) {
          sessionTokenRef.current = tok;
          return tok;
        }
      }
    } catch {
      // Ignore network errors while bridge is unavailable
    }
    return null;
  }, []);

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

  // Live Bridge connection: WebSocket with exponential backoff + SSE fallback + race protection
  useEffect(() => {
    if (useLocalDemo) return;

    let disposed = false;
    let ws: WebSocket | null = null;
    let sse: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let wsFailureCount = 0;
    let backoffMs = 800;
    let streamGeneration = 0;
    let lastAppliedVersion = -1;
    let lastBootId: string | null = null;
    let hasReceivedLiveStreamSnapshot = false;
    const httpAbortController = new AbortController();

    const origin = resolveBridgeOrigin();
    const wsUrl = `${origin.replace(/^http/, 'ws')}/ws`;
    const sseUrl = `${origin}/events`;

    const acceptSnapshot = (
      candidate: unknown,
      source: 'http' | 'ws' | 'sse',
      allowRestartReset: boolean
    ): boolean => {
      if (!isValidCollabSnapshot(candidate)) {
        return false;
      }

      if (candidate.bootId) {
        if (lastBootId !== null && candidate.bootId !== lastBootId) {
          // Bridge process restarted -> clear cached token and accept fresh version sequence
          lastBootId = candidate.bootId;
          lastAppliedVersion = -1;
          sessionTokenRef.current = null;
        } else if (lastBootId === null) {
          lastBootId = candidate.bootId;
        }
      } else if (allowRestartReset && candidate.version < lastAppliedVersion) {
        // Legacy bridge without bootId restarted on a brand-new connection
        lastAppliedVersion = -1;
      }

      if (source === 'http') {
        if (hasReceivedLiveStreamSnapshot && candidate.version <= lastAppliedVersion) {
          return false;
        }
        if (candidate.version <= lastAppliedVersion) {
          return false;
        }
      } else {
        if (candidate.version < lastAppliedVersion) {
          return false;
        }
        hasReceivedLiveStreamSnapshot = true;
      }

      lastAppliedVersion = candidate.version;
      setSnapshot(candidate);
      return true;
    };

    const cleanupStreams = () => {
      streamGeneration += 1;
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
      const gen = ++streamGeneration;
      let gotSnapshotThisConn = false;
      setConnection('reconnecting');

      const nextSse = new EventSource(sseUrl);
      sse = nextSse;

      nextSse.addEventListener('snapshot', (ev: MessageEvent) => {
        if (disposed || gen !== streamGeneration) return;
        try {
          const parsed: unknown = JSON.parse(String(ev.data));
          if (acceptSnapshot(parsed, 'sse', !gotSnapshotThisConn)) {
            gotSnapshotThisConn = true;
            wsFailureCount = 0;
            backoffMs = 800;
            setConnection('sse');
          }
        } catch {
          // Ignore malformed SSE frame and preserve last valid snapshot
        }
      });

      nextSse.onerror = () => {
        if (disposed || gen !== streamGeneration) return;
        nextSse.close();
        if (sse === nextSse) sse = null;
        setConnection('reconnecting');
        const delay = backoffMs;
        backoffMs = Math.min(Math.round(backoffMs * 1.6), 8000);
        reconnectTimer = window.setTimeout(() => {
          if (!disposed && gen === streamGeneration) {
            connectWs();
          }
        }, delay);
      };
    };

    const connectWs = () => {
      if (disposed) return;
      const gen = ++streamGeneration;
      let gotSnapshotThisConn = false;
      setConnection('reconnecting');

      let nextWs: WebSocket;
      try {
        nextWs = new WebSocket(wsUrl);
      } catch {
        connectSse();
        return;
      }
      ws = nextWs;

      nextWs.onopen = () => {
        if (disposed || gen !== streamGeneration) return;
        // Do NOT reset wsFailureCount / backoffMs here; wait for the first valid snapshot frame
        // so immediate open+close flaps still back off and fall back cleanly to SSE.
      };

      nextWs.onmessage = (event) => {
        if (disposed || gen !== streamGeneration) return;
        try {
          const msg = JSON.parse(String(event.data)) as {
            type?: unknown;
            payload?: unknown;
          };
          if (msg.type === 'snapshot' && msg.payload !== undefined) {
            if (acceptSnapshot(msg.payload, 'ws', !gotSnapshotThisConn)) {
              gotSnapshotThisConn = true;
              wsFailureCount = 0;
              backoffMs = 800;
              setConnection('ws');
            }
          }
        } catch {
          // Ignore malformed WS frame and preserve last valid snapshot
        }
      };

      nextWs.onerror = () => {
        // Handled cleanly in onclose
      };

      nextWs.onclose = () => {
        if (disposed || gen !== streamGeneration) return;
        if (ws === nextWs) ws = null;
        wsFailureCount += 1;
        setConnection('reconnecting');

        if (wsFailureCount >= 2) {
          connectSse();
        } else {
          const delay = backoffMs;
          backoffMs = Math.min(Math.round(backoffMs * 1.6), 6000);
          reconnectTimer = window.setTimeout(() => {
            if (!disposed && gen === streamGeneration) {
              connectWs();
            }
          }, delay);
        }
      };
    };

    // Prefetch session token if not embedded (e.g., Vite dev server)
    void ensureSessionToken();

    // Hydrate initial snapshot immediately over HTTP if reachable (monotonic version check guards against races)
    void fetch(`${origin}/api/snapshot`, {
      cache: 'no-store',
      signal: httpAbortController.signal
    })
      .then((res) => (res.ok ? (res.json() as Promise<unknown>) : null))
      .then((snap) => {
        if (!disposed && snap !== null) {
          acceptSnapshot(snap, 'http', false);
        }
      })
      .catch(() => {
        // Bridge might still be starting; WS reconnect handles it
      });

    connectWs();

    return () => {
      disposed = true;
      httpAbortController.abort();
      cleanupStreams();
    };
  }, [useLocalDemo, ensureSessionToken]);

  const postDemoControl = useCallback(
    async (body: Record<string, unknown>) => {
      const origin = resolveBridgeOrigin();
      const token = await ensureSessionToken();
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['X-FleetCanvas-Token'] = token;
      await fetch(`${origin}/api/demo/control`, {
        method: 'POST',
        headers,
        body: JSON.stringify(body)
      }).catch(() => undefined);
    },
    [ensureSessionToken]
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
        const token = await ensureSessionToken();
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (token) headers['X-FleetCanvas-Token'] = token;
        const res = await fetch(`${origin}/api/focus`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ workspaceId, terminalId })
        });
        if (!res.ok) {
          return { focused: false, via: 'none', reason: '本地桥接服务暂未响应跳转请求' };
        }
        return parseFocusResult(await res.json());
      } catch {
        return { focused: false, via: 'none', reason: '无法连接本地桥接服务' };
      }
    },
    [useLocalDemo, ensureSessionToken]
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
