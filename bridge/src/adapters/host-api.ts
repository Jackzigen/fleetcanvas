import path from 'node:path';
import {
  HostAgentStatusChangedSchema,
  HostAgentsListSchema,
  HostProjectListSchema,
  HostToolHookSchema,
  HostWorkspaceListSchema,
  formatModelBadge,
  makeAvatarLabel,
  pickAgentColor,
  type PresenceRecord,
  type ProjectGroup,
  type WorkspaceNode
} from '../types.js';
import type { CollabStateMachine } from '../state/collab-state-machine.js';

/**
 * Minimal typed surface matching Orca Plugin Host API v1 (`docs/reference/plugin-host-api.md`).
 */
export interface OrcaDisposable {
  dispose(): void;
}

export interface OrcaHostBridge {
  api: { major: number; minor: number };
  host: {
    has(method: string): boolean;
    call<T = unknown>(method: string, params?: Record<string, unknown>): Promise<T>;
  };
  events: {
    on(event: string, handler: (payload: unknown) => void): OrcaDisposable;
  };
  hooks?: {
    on(
      hook: string,
      handler: (event: unknown, next: (updated?: unknown) => unknown) => unknown
    ): OrcaDisposable;
  };
  log?(message: string): void;
}

export interface FocusRequest {
  workspaceId?: string | null;
  terminalId?: string | null;
}

export interface FocusResult {
  focused: boolean;
  via: 'terminal.focus' | 'workspace.open' | 'none';
  reason?: string;
}

/**
 * Tier 1A Adapter: connects Orca Plugin Host API v1 (worker surface) to CollabStateMachine.
 * Strictly guards newer Host API calls with `host.has(...)` and parses every payload with
 * Zod `.passthrough()` so upstream changes never break the worker.
 */
export class HostApiAdapter {
  private readonly orca: OrcaHostBridge;
  private readonly stateMachine: CollabStateMachine;
  private readonly disposables: OrcaDisposable[] = [];
  private readonly pollIntervalMs: number;
  private pollTimer: NodeJS.Timeout | null = null;
  private syncing = false;

  constructor(
    orca: OrcaHostBridge,
    stateMachine: CollabStateMachine,
    options?: { pollIntervalMs?: number }
  ) {
    this.orca = orca;
    this.stateMachine = stateMachine;
    this.pollIntervalMs = options?.pollIntervalMs ?? 3000;
  }

  /**
   * Attaches event listeners, observational tool hooks, and initial sync.
   */
  async start(): Promise<void> {
    this.attachEvents();
    this.attachHooks();
    await this.syncOnce();

    if (!this.pollTimer) {
      this.pollTimer = setInterval(() => {
        void this.syncOnce();
      }, this.pollIntervalMs);
      this.pollTimer.unref?.();
    }
  }

  stop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    while (this.disposables.length > 0) {
      const d = this.disposables.pop();
      try {
        d?.dispose();
      } catch {
        // Ignore disposal errors during worker shutdown
      }
    }
  }

  private attachEvents(): void {
    const onWorkspaceChange = () => {
      void this.syncOnce();
    };

    this.disposables.push(this.orca.events.on('workspace.created', onWorkspaceChange));
    this.disposables.push(this.orca.events.on('workspace.removed', onWorkspaceChange));
    this.disposables.push(this.orca.events.on('workspace.changed', onWorkspaceChange));

    this.disposables.push(
      this.orca.events.on('agent.status.changed', (rawPayload) => {
        const parsed = HostAgentStatusChangedSchema.safeParse(rawPayload);
        if (!parsed.success) return;
        const data = parsed.data;
        const workspaceId = data.workspaceListId ?? data.workspaceId ?? null;
        const agentId =
          data.sessionId ??
          data.terminalId ??
          data.paneKey ??
          `${workspaceId ?? 'global'}:agent`;

        this.stateMachine.applyAgentStatusChanged(
          {
            id: agentId,
            workspaceId,
            terminalId: data.terminalId ?? null,
            paneKey: data.paneKey ?? null,
            name: data.title ?? undefined,
            agentKind: data.agent ?? undefined,
            state: data.state,
            stateStartedAt: data.mainAgent?.stateStartedAt ?? data.receivedAt ?? Date.now()
          },
          data.receivedAt ?? Date.now()
        );
      })
    );
  }

  private attachHooks(): void {
    if (!this.orca.hooks) return;

    // Purely observational: return immediately with undefined so we NEVER block or deny Orca.
    this.disposables.push(
      this.orca.hooks.on('agent.tool.before', (rawEvent) => {
        const parsed = HostToolHookSchema.safeParse(rawEvent);
        if (parsed.success) {
          this.stateMachine.applyToolHook('before', {
            agent: parsed.data.agent,
            workspaceId: parsed.data.workspaceId ?? null,
            terminalId: parsed.data.terminalId ?? null,
            tool: parsed.data.tool,
            input: parsed.data.input,
            callId: parsed.data.callId
          });
        }
        return undefined;
      })
    );

    this.disposables.push(
      this.orca.hooks.on('agent.tool.after', (rawEvent) => {
        const parsed = HostToolHookSchema.safeParse(rawEvent);
        if (parsed.success) {
          this.stateMachine.applyToolHook('after', {
            agent: parsed.data.agent,
            workspaceId: parsed.data.workspaceId ?? null,
            terminalId: parsed.data.terminalId ?? null,
            tool: parsed.data.tool,
            input: parsed.data.input,
            output: parsed.data.output,
            callId: parsed.data.callId
          });
        }
        return undefined;
      })
    );
  }

  /**
   * Pulls projects, workspaces, and active agents from Orca Host API v1.
   */
  async syncOnce(now = Date.now()): Promise<boolean> {
    if (this.syncing) return false;
    this.syncing = true;

    try {
      const projects: ProjectGroup[] = [];
      const projectById = new Map<string, ProjectGroup>();

      if (this.orca.host.has('project.list')) {
        const rawProjects = await this.orca.host.call('project.list', {}).catch(() => null);
        const parsedProjects = HostProjectListSchema.safeParse(rawProjects);
        if (parsedProjects.success) {
          for (const p of parsedProjects.data.projects) {
            const proj: ProjectGroup = {
              id: p.id,
              name: p.name?.trim() || (p.path ? path.basename(p.path) : p.id),
              path: p.path ?? '',
              hostId: p.hostId ?? 'local',
              kind: p.kind ?? 'git'
            };
            projects.push(proj);
            projectById.set(proj.id, proj);
          }
        }
      }

      const workspaces: WorkspaceNode[] = [];
      if (this.orca.host.has('workspace.list')) {
        const params = this.orca.api.minor >= 7 ? { includeStatus: true } : {};
        const rawWs = await this.orca.host.call('workspace.list', params);
        const parsedWs = HostWorkspaceListSchema.safeParse(rawWs);
        if (parsedWs.success) {
          for (const w of parsedWs.data.workspaces) {
            const projId = w.projectId ?? (w.project ? `proj:${w.project}` : 'proj:default');
            let proj = projectById.get(projId);
            if (!proj) {
              proj = {
                id: projId,
                name: w.project?.trim() || (w.path ? path.basename(path.dirname(w.path)) : '工作空间'),
                path: w.path ? path.dirname(w.path) : '',
                hostId: w.hostId ?? 'local',
                kind: w.kind === 'folder' ? 'folder' : 'git'
              };
              projectById.set(projId, proj);
              projects.push(proj);
            }

            workspaces.push({
              id: w.id,
              projectId: proj.id,
              projectName: proj.name,
              name: w.name?.trim() || w.branch?.trim() || path.basename(w.path) || w.id,
              path: w.path,
              branch: w.branch ?? null,
              kind: w.kind,
              hostId: w.hostId ?? 'local',
              repoKey: null,
              isGitRepo: w.kind === 'worktree',
              dirtyFiles: [],
              modules: [],
              testStatus: 'unknown',
              lastActivityAt: w.status?.lastActivityAt ?? null
            });
          }
        }
      }

      this.stateMachine.ingestProjectsAndWorkspaces(projects, workspaces, now);

      const agents: PresenceRecord[] = [];
      if (this.orca.host.has('agents.list')) {
        const supportsWorkspaceId = this.orca.api.minor >= 10;
        const targets =
          supportsWorkspaceId && workspaces.length > 0
            ? workspaces.map((w) => ({ workspaceId: w.id, projectId: w.projectId }))
            : [{ workspaceId: undefined, projectId: null }];

        for (const target of targets) {
          const rawAgents = await this.orca.host
            .call(
              'agents.list',
              target.workspaceId ? { workspaceId: target.workspaceId } : {}
            )
            .catch(() => null);
          const parsedAgents = HostAgentsListSchema.safeParse(rawAgents);
          if (!parsedAgents.success) continue;

          for (let i = 0; i < parsedAgents.data.agents.length; i += 1) {
            const a = parsedAgents.data.agents[i];
            if (!a) continue;
            const agentId =
              a.sessionId ??
              a.terminalId ??
              `${target.workspaceId ?? 'focused'}:agent:${i}`;
            const kind = a.agent ?? 'agent';
            const name = a.title?.trim() || `${formatModelBadge(kind)} #${i + 1}`;

            agents.push({
              id: agentId,
              name,
              agentKind: kind,
              modelBadge: formatModelBadge(kind),
              color: pickAgentColor(agentId, kind),
              avatarLabel: makeAvatarLabel(name),
              state: a.state,
              workspaceId: target.workspaceId ?? null,
              projectId: target.projectId,
              terminalId: a.terminalId ?? null,
              paneKey: null,
              parentAgentId: null,
              taskTitle: a.task?.title ?? null,
              stateStartedAt: a.stateStartedAt ?? now,
              lastSeenAt: now,
              testStatus: 'unknown'
            });
          }
        }
      }

      if (agents.length > 0 || workspaces.length > 0) {
        this.stateMachine.ingestAgents(agents, now, { replaceMissing: true });
      }
      this.stateMachine.setAdapterHealth('hostApi', 'connected', now);
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.stateMachine.setAdapterHealth('hostApi', 'degraded', now, msg);
      this.orca.log?.(`[FleetCanvas] Host API sync degraded: ${msg}`);
      return false;
    } finally {
      this.syncing = false;
    }
  }

  /**
   * Jumps back to the corresponding Orca terminal pane or workspace in one click.
   */
  async focusTarget(req: FocusRequest): Promise<FocusResult> {
    if (req.terminalId && this.orca.host.has('terminal.focus')) {
      try {
        const res = await this.orca.host.call<{ focused?: boolean }>('terminal.focus', {
          terminalId: req.terminalId
        });
        if (res?.focused !== false) {
          return { focused: true, via: 'terminal.focus' };
        }
      } catch (error) {
        this.orca.log?.(
          `[FleetCanvas] terminal.focus failed, falling back to workspace.open: ${String(error)}`
        );
      }
    }

    if (req.workspaceId && this.orca.host.has('workspace.open')) {
      try {
        await this.orca.host.call('workspace.open', { workspaceId: req.workspaceId });
        return { focused: true, via: 'workspace.open' };
      } catch (error) {
        return {
          focused: false,
          via: 'none',
          reason: error instanceof Error ? error.message : String(error)
        };
      }
    }

    return {
      focused: false,
      via: 'none',
      reason: '当前环境不支持终端跳转或缺少目标标识'
    };
  }
}
