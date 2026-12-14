import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CollabStateMachine,
  FleetBridgeServer,
  GitScanAdapter,
  HostApiAdapter,
  type CollabSnapshot,
  type FocusRequest,
  type OrcaDisposable,
  type OrcaHostBridge
} from 'fleetcanvas';

export interface OrcaPluginWorkerApi extends OrcaHostBridge {
  commands: {
    register(
      id: string,
      handler: (args?: unknown, ctx?: { signal?: AbortSignal }) => unknown
    ): OrcaDisposable;
  };
  panels: {
    handle(
      name: string,
      handler: (input: unknown, ctx?: { panel?: string; signal?: AbortSignal }) => unknown
    ): OrcaDisposable;
    post(event: string, payload: unknown, target?: { panel?: string }): void;
  };
  settings?: {
    get(key?: string): Promise<unknown>;
  };
}

export interface CompactRadarSummary {
  canvasUrl: string;
  version: number;
  agents: Array<{
    id: string;
    name: string;
    modelBadge: string;
    color: string;
    avatarLabel: string;
    state: string;
    workspaceId: string | null;
    terminalId: string | null;
    actionLabel: string;
  }>;
  conflicts: Array<{
    filePath: string;
    agentNames: string[];
  }>;
  gates: Array<{
    agentId: string;
    agentName: string;
    branch: string | null;
    workspaceId: string | null;
    terminalId: string | null;
    reason: string;
  }>;
}

interface ActiveWorkerRuntime {
  generation: number;
  disposed: boolean;
  server: FleetBridgeServer;
  hostAdapter: HostApiAdapter;
  gitAdapter: GitScanAdapter;
  unsubscribe: () => void;
  disposables: OrcaDisposable[];
  throttleTimer: NodeJS.Timeout | null;
  pendingSnapshot: CollabSnapshot | null;
}

let activeRuntime: ActiveWorkerRuntime | null = null;
let lifecycleGeneration = 0;

export function resolvePluginWebDist(baseUrl: string = import.meta.url): string | null {
  try {
    const currentDir = path.dirname(fileURLToPath(baseUrl));
    const candidates = [
      // Self-contained Orca release package (`release/orca-plugin/dist/worker.mjs` -> `../web`)
      path.resolve(currentDir, '../web'),
      // Colocated web directory
      path.resolve(currentDir, 'web'),
      // Monorepo local development (`orca-plugin/dist/worker.mjs` or `orca-plugin/src/worker.ts` -> `../../web/dist`)
      path.resolve(currentDir, '../../web/dist')
    ];
    for (const dir of candidates) {
      if (existsSync(path.join(dir, 'index.html'))) {
        return dir;
      }
    }
  } catch {
    // Ignore when executed in a synthetic test URL environment
  }
  return null;
}

function isAddrInUseError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  return (error as NodeJS.ErrnoException).code === 'EADDRINUSE';
}

export function buildCompactSummary(
  snapshot: CollabSnapshot,
  canvasUrl: string
): CompactRadarSummary {
  const cursorByAgent = new Map(snapshot.cursors.map((c) => [c.agentId, c]));
  return {
    canvasUrl,
    version: snapshot.version,
    agents: snapshot.agents.map((a) => ({
      id: a.id,
      name: a.name,
      modelBadge: a.modelBadge,
      color: a.color,
      avatarLabel: a.avatarLabel,
      state: a.state,
      workspaceId: a.workspaceId,
      terminalId: a.terminalId,
      actionLabel: cursorByAgent.get(a.id)?.actionLabel ?? '在线协作中'
    })),
    conflicts: snapshot.conflicts.map((c) => ({
      filePath: c.filePath,
      agentNames: Array.from(new Set(c.participants.map((p) => p.agentName)))
    })),
    gates: snapshot.gates.map((g) => ({
      agentId: g.agentId,
      agentName: g.agentName,
      branch: g.branch,
      workspaceId: g.workspaceId,
      terminalId: g.terminalId,
      reason: g.reason
    }))
  };
}

async function readPluginSettings(orca: OrcaPluginWorkerApi): Promise<{
  port: number;
  scanIntervalMs: number;
}> {
  let port = 4321;
  let scanIntervalMs = 2000;

  try {
    if (orca.settings) {
      const rawPort = await orca.settings.get('bridgePort');
      const rawScan = await orca.settings.get('scanIntervalMs');
      if (typeof rawPort === 'number' && (rawPort === 0 || (rawPort >= 1024 && rawPort <= 65535))) {
        port = Math.floor(rawPort);
      }
      if (typeof rawScan === 'number' && rawScan >= 1000 && rawScan <= 30000) {
        scanIntervalMs = Math.floor(rawScan);
      }
    } else if (orca.host.has('settings.get')) {
      const res = (await orca.host.call('settings.get', {})) as {
        settings?: Record<string, unknown>;
      };
      const rawPort = res?.settings?.bridgePort;
      const rawScan = res?.settings?.scanIntervalMs;
      if (typeof rawPort === 'number' && (rawPort === 0 || (rawPort >= 1024 && rawPort <= 65535))) {
        port = Math.floor(rawPort);
      }
      if (typeof rawScan === 'number' && rawScan >= 1000 && rawScan <= 30000) {
        scanIntervalMs = Math.floor(rawScan);
      }
    }
  } catch {
    // Fall back safely to defaults when settings capability is declined or unavailable
  }

  return { port, scanIntervalMs };
}

function updateStatusBar(orca: OrcaPluginWorkerApi, snapshot: CollabSnapshot): void {
  if (!orca.host.has('statusBar.update')) return;

  let text = 'FleetCanvas';
  let tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' = 'neutral';

  if (snapshot.conflicts.length > 0) {
    text = `FleetCanvas · ${snapshot.conflicts.length} 冲突`;
    tone = 'danger';
  } else if (snapshot.gates.length > 0) {
    text = `FleetCanvas · ${snapshot.gates.length} 待拍板`;
    tone = 'warning';
  } else if (snapshot.stats.workingCount > 0) {
    text = `FleetCanvas · ${snapshot.stats.workingCount} 在线`;
    tone = 'success';
  }

  void orca.host
    .call('statusBar.update', {
      id: 'fleet-status',
      text,
      tone
    })
    .catch(() => {
      // Non-fatal if status bar update is unavailable on headless server
    });
}

async function disposeRuntime(rt: ActiveWorkerRuntime): Promise<void> {
  rt.disposed = true;
  if (rt.throttleTimer) {
    clearTimeout(rt.throttleTimer);
    rt.throttleTimer = null;
  }
  rt.pendingSnapshot = null;
  rt.unsubscribe();
  rt.gitAdapter.stop();
  rt.hostAdapter.stop();
  for (const d of rt.disposables) {
    try {
      d.dispose();
    } catch {
      // Ignore cleanup errors
    }
  }
  await rt.server.stop();
}

/**
 * Orca Manifest v2 trusted-worker default export (`activate`).
 * Starts the local FleetCanvas bridge on 127.0.0.1, bridges Host API v1 events +
 * observational tool hooks + 2s Git worktree conflict scans, and feeds the sandboxed sidebar radar.
 */
export default async function activate(orca: OrcaPluginWorkerApi): Promise<void> {
  if (activeRuntime) {
    await deactivate();
  }

  const gen = ++lifecycleGeneration;
  const { port, scanIntervalMs } = await readPluginSettings(orca);
  if (gen !== lifecycleGeneration) return;

  const stateMachine = new CollabStateMachine({ mode: 'plugin' });
  const hostAdapter = new HostApiAdapter(orca, stateMachine, { pollIntervalMs: 3000 });
  const staticDir = resolvePluginWebDist();

  const gitAdapter = new GitScanAdapter({
    intervalMs: scanIntervalMs,
    getWorkspaces: () => stateMachine.getWorkspacesForScan(),
    onScanResults: (results, scanGeneration) => {
      stateMachine.applyGitScan(results, Date.now(), { scanGeneration });
    },
    onError: (err) => {
      stateMachine.setAdapterHealth('gitScan', 'degraded', Date.now(), err.message);
    }
  });

  const makeServer = (bindPort: number) =>
    new FleetBridgeServer({
      stateMachine,
      port: bindPort,
      host: '127.0.0.1',
      staticDir,
      onFocusRequest: async (req: FocusRequest) => hostAdapter.focusTarget(req)
    });

  let activeServer = makeServer(port);
  let bound: { host: string; port: number; url: string };

  try {
    bound = await activeServer.start();
  } catch (error) {
    await activeServer.stop().catch(() => undefined);
    if (isAddrInUseError(error) && port !== 0) {
      orca.log?.(
        `[FleetCanvas] Configured port ${port} is already in use (EADDRINUSE); falling back to an ephemeral loopback port.`
      );
      activeServer = makeServer(0);
      try {
        bound = await activeServer.start();
      } catch (fallbackErr) {
        await activeServer.stop().catch(() => undefined);
        throw fallbackErr;
      }
    } else {
      const msg = error instanceof Error ? error.message : String(error);
      orca.log?.(`[FleetCanvas] Failed to start local bridge: ${msg}`);
      throw error;
    }
  }

  if (gen !== lifecycleGeneration) {
    await activeServer.stop().catch(() => undefined);
    return;
  }

  await startRuntime(orca, stateMachine, hostAdapter, gitAdapter, activeServer, bound.url, gen);
}

async function startRuntime(
  orca: OrcaPluginWorkerApi,
  stateMachine: CollabStateMachine,
  hostAdapter: HostApiAdapter,
  gitAdapter: GitScanAdapter,
  server: FleetBridgeServer,
  canvasUrl: string,
  generation: number
): Promise<void> {
  const disposables: OrcaDisposable[] = [];

  disposables.push(
    orca.panels.handle('fleet.summary', async () =>
      buildCompactSummary(stateMachine.getSnapshot(), canvasUrl)
    )
  );

  disposables.push(
    orca.panels.handle('fleet.focus', async (rawInput) => {
      const input =
        typeof rawInput === 'object' && rawInput !== null
          ? (rawInput as Record<string, unknown>)
          : {};
      return hostAdapter.focusTarget({
        workspaceId: typeof input.workspaceId === 'string' ? input.workspaceId : null,
        terminalId: typeof input.terminalId === 'string' ? input.terminalId : null
      });
    })
  );

  disposables.push(
    orca.commands.register('show-canvas-url', async () => {
      return `FleetCanvas 本地画布地址：${canvasUrl}（可在右侧边栏点击「打开宽屏协作画布」直达）`;
    })
  );

  const runtime: ActiveWorkerRuntime = {
    generation,
    disposed: false,
    server,
    hostAdapter,
    gitAdapter,
    unsubscribe: () => undefined,
    disposables,
    throttleTimer: null,
    pendingSnapshot: null
  };

  const flushUpdate = (snap: CollabSnapshot) => {
    if (runtime.disposed || generation !== lifecycleGeneration) return;
    try {
      orca.panels.post('fleet.update', buildCompactSummary(snap, canvasUrl));
    } catch {
      // No panel open yet — safe to ignore
    }
    updateStatusBar(orca, snap);
  };

  // Throttle panel posts well below Orca's 200 posts / 10s rate budget using shared runtime state
  runtime.unsubscribe = stateMachine.subscribe((snap) => {
    if (runtime.disposed) return;
    runtime.pendingSnapshot = snap;
    if (runtime.throttleTimer) return;
    runtime.throttleTimer = setTimeout(() => {
      runtime.throttleTimer = null;
      if (runtime.disposed || generation !== lifecycleGeneration) return;
      if (runtime.pendingSnapshot) {
        const toSend = runtime.pendingSnapshot;
        runtime.pendingSnapshot = null;
        flushUpdate(toSend);
      }
    }, 250);
    runtime.throttleTimer.unref?.();
  });

  activeRuntime = runtime;

  await hostAdapter.start();

  if (runtime.disposed || generation !== lifecycleGeneration) {
    if (activeRuntime === runtime) {
      activeRuntime = null;
    }
    await disposeRuntime(runtime);
    return;
  }

  gitAdapter.start();
  updateStatusBar(orca, stateMachine.getSnapshot());
  orca.log?.(`[FleetCanvas] Bridge started at ${canvasUrl}`);
}

export async function deactivate(): Promise<void> {
  lifecycleGeneration += 1;
  const rt = activeRuntime;
  activeRuntime = null;
  if (!rt) return;
  await disposeRuntime(rt);
}
