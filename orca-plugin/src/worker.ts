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
  server: FleetBridgeServer;
  hostAdapter: HostApiAdapter;
  gitAdapter: GitScanAdapter;
  unsubscribe: () => void;
  disposables: OrcaDisposable[];
  throttleTimer: NodeJS.Timeout | null;
}

let activeRuntime: ActiveWorkerRuntime | null = null;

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

/**
 * Orca Manifest v2 trusted-worker default export (`activate`).
 * Starts the local FleetCanvas bridge on 127.0.0.1, bridges Host API v1 events +
 * observational tool hooks + 2s Git worktree conflict scans, and feeds the sandboxed sidebar radar.
 */
export default async function activate(orca: OrcaPluginWorkerApi): Promise<void> {
  // Guard optional clean shutdown if reactivated in tests
  if (activeRuntime) {
    await deactivate();
  }

  const { port, scanIntervalMs } = await readPluginSettings(orca);
  const stateMachine = new CollabStateMachine({ mode: 'plugin' });
  const hostAdapter = new HostApiAdapter(orca, stateMachine, { pollIntervalMs: 3000 });

  const gitAdapter = new GitScanAdapter({
    intervalMs: scanIntervalMs,
    getWorkspaces: () => stateMachine.getWorkspacesForScan(),
    onScanResults: (results) => {
      stateMachine.applyGitScan(results);
    },
    onError: (err) => {
      stateMachine.setAdapterHealth('gitScan', 'degraded', Date.now(), err.message);
    }
  });

  const server = new FleetBridgeServer({
    stateMachine,
    port,
    host: '127.0.0.1',
    onFocusRequest: async (req: FocusRequest) => hostAdapter.focusTarget(req)
  });

  // Bind configured port; if already in use (e.g. standalone CLI running), bind an ephemeral port
  let bound: { host: string; port: number; url: string };
  try {
    bound = await server.start();
  } catch {
    const fallbackServer = new FleetBridgeServer({
      stateMachine,
      port: 0,
      host: '127.0.0.1',
      onFocusRequest: async (req: FocusRequest) => hostAdapter.focusTarget(req)
    });
    bound = await fallbackServer.start();
    await startRuntime(orca, stateMachine, hostAdapter, gitAdapter, fallbackServer, bound.url);
    return;
  }

  await startRuntime(orca, stateMachine, hostAdapter, gitAdapter, server, bound.url);
}

async function startRuntime(
  orca: OrcaPluginWorkerApi,
  stateMachine: CollabStateMachine,
  hostAdapter: HostApiAdapter,
  gitAdapter: GitScanAdapter,
  server: FleetBridgeServer,
  canvasUrl: string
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
    orca.commands.register('open-canvas', async () => {
      return `FleetCanvas 宽屏协作画布已就绪：${canvasUrl}`;
    })
  );

  // Throttle panel posts well below Orca's 200 posts / 10s rate budget
  let throttleTimer: NodeJS.Timeout | null = null;
  let pendingSnapshot: CollabSnapshot | null = null;

  const flushUpdate = (snap: CollabSnapshot) => {
    try {
      orca.panels.post('fleet.update', buildCompactSummary(snap, canvasUrl));
    } catch {
      // No panel open yet — safe to ignore
    }
    updateStatusBar(orca, snap);
  };

  const unsubscribe = stateMachine.subscribe((snap) => {
    pendingSnapshot = snap;
    if (throttleTimer) return;
    throttleTimer = setTimeout(() => {
      throttleTimer = null;
      if (pendingSnapshot) {
        const toSend = pendingSnapshot;
        pendingSnapshot = null;
        flushUpdate(toSend);
      }
    }, 250);
    throttleTimer.unref?.();
  });

  activeRuntime = {
    server,
    hostAdapter,
    gitAdapter,
    unsubscribe,
    disposables,
    throttleTimer
  };

  await hostAdapter.start();
  gitAdapter.start();
  updateStatusBar(orca, stateMachine.getSnapshot());
  orca.log?.(`[FleetCanvas] Bridge started at ${canvasUrl}`);
}

export async function deactivate(): Promise<void> {
  const rt = activeRuntime;
  activeRuntime = null;
  if (!rt) return;

  if (rt.throttleTimer) {
    clearTimeout(rt.throttleTimer);
  }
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
