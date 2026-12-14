import path from 'node:path';
import {
  HostAgentRowSchema,
  HostAgentStatusChangedSchema,
  HostProjectSchema,
  HostToolHookSchema,
  HostWorkspaceEventSchema,
  HostWorkspaceSchema,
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

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : null;
}

/**
 * Tier 1A Adapter: connects Orca Plugin Host API v1 (worker surface) to CollabStateMachine.
 * Strictly guards newer Host API calls with `host.has(...)`, maps raw worktree IDs to canonical
 * `workspace.list` IDs, parses every row tolerantly, and prevents stale async syncs from clobbering
 * newer real-time events or leaking timers after `stop()`.
 */
export class HostApiAdapter {
  private readonly orca: OrcaHostBridge;
  private readonly stateMachine: CollabStateMachine;
  private readonly disposables: OrcaDisposable[] = [];
  private readonly pollIntervalMs: number;
  private readonly workspaceAliases = new Map<string, string>();
  private pollTimer: NodeJS.Timeout | null = null;
  private syncing = false;
  private stopped = false;
  private lifecycleGen = 0;

  constructor(
    orca: OrcaHostBridge,
    stateMachine: CollabStateMachine,
    options?: { pollIntervalMs?: number }
  ) {
    this.orca = orca;
    this.stateMachine = stateMachine;
    this.pollIntervalMs = options?.pollIntervalMs ?? 3000;
  }

  private registerWorkspaceAlias(rawId: string | null | undefined, canonicalId: string | null | undefined): void {
    const raw = rawId?.trim();
    const canonical = canonicalId?.trim();
    if (!raw || !canonical || raw === canonical) return;
    this.workspaceAliases.set(raw, canonical);
    this.stateMachine.registerWorkspaceAlias(raw, canonical);
  }

  private resolveAuthoritativeWorkspaceId(rawId: string | null | undefined): string | null {
    if (!rawId) return null;
    return this.workspaceAliases.get(rawId) ?? rawId;
  }

  private resolveWorkspaceId(rawId: string | null | undefined): string | null {
    if (!rawId) return null;
    const mapped = this.workspaceAliases.get(rawId);
    return this.stateMachine.resolveWorkspaceId(mapped ?? rawId);
  }

  /**
   * Attaches event listeners, observational tool hooks, and initial sync.
   */
  async start(): Promise<void> {
    this.stopped = false;
    const gen = ++this.lifecycleGen;
    this.attachEvents();
    this.attachHooks();
    await this.syncOnce();

    if (this.stopped || this.lifecycleGen !== gen) {
      return;
    }

    if (!this.pollTimer) {
      this.pollTimer = setInterval(() => {
        void this.syncOnce();
      }, this.pollIntervalMs);
      this.pollTimer.unref?.();
    }
  }

  stop(): void {
    this.stopped = true;
    this.lifecycleGen += 1;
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
    const onWorkspaceLifecycle = (rawPayload: unknown) => {
      if (this.stopped) return;
      const parsed = HostWorkspaceEventSchema.safeParse(rawPayload);
      if (parsed.success && parsed.data.workspaceId && parsed.data.workspaceListId) {
        this.registerWorkspaceAlias(parsed.data.workspaceId, parsed.data.workspaceListId);
      }
      void this.syncOnce();
    };

    this.disposables.push(this.orca.events.on('workspace.created', onWorkspaceLifecycle));
    this.disposables.push(this.orca.events.on('workspace.removed', onWorkspaceLifecycle));
    this.disposables.push(
      this.orca.events.on('workspace.changed', () => {
        if (this.stopped) return;
        void this.syncOnce();
      })
    );

    this.disposables.push(
      this.orca.events.on('agent.status.changed', (rawPayload) => {
        if (this.stopped) return;
        const parsed = HostAgentStatusChangedSchema.safeParse(rawPayload);
        if (!parsed.success) return;
        const data = parsed.data;
        if (data.workspaceId && data.workspaceListId) {
          this.registerWorkspaceAlias(data.workspaceId, data.workspaceListId);
        }
        const workspaceId =
          data.workspaceListId ?? this.resolveAuthoritativeWorkspaceId(data.workspaceId);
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
        if (this.stopped) return undefined;
        const parsed = HostToolHookSchema.safeParse(rawEvent);
        if (parsed.success) {
          this.stateMachine.applyToolHook('before', {
            agent: parsed.data.agent,
            workspaceId: this.resolveAuthoritativeWorkspaceId(parsed.data.workspaceId),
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
        if (this.stopped) return undefined;
        const parsed = HostToolHookSchema.safeParse(rawEvent);
        if (parsed.success) {
          this.stateMachine.applyToolHook('after', {
            agent: parsed.data.agent,
            workspaceId: this.resolveAuthoritativeWorkspaceId(parsed.data.workspaceId),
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
    if (this.syncing || this.stopped) return false;
    this.syncing = true;
    const startGen = this.lifecycleGen;
    const pollStartSeq = this.stateMachine.getRealtimeEventSeq();

    try {
      const partialErrors: string[] = [];
      const projects: ProjectGroup[] = [];
      const projectById = new Map<string, ProjectGroup>();

      if (this.orca.host.has('project.list')) {
        const rawProjects = await this.orca.host.call('project.list', {}).catch(() => null);
        const projRec = asRecord(rawProjects);
        const projArray = Array.isArray(projRec?.projects) ? projRec.projects : null;
        if (projArray) {
          for (const rawItem of projArray) {
            const parsedProject = HostProjectSchema.safeParse(rawItem);
            if (!parsedProject.success) {
              partialErrors.push('部分 project.list 记录解析失败');
              continue;
            }
            const p = parsedProject.data;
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

      if (this.stopped || this.lifecycleGen !== startGen) {
        return false;
      }

      let workspaceListSucceeded = false;
      const workspaces: WorkspaceNode[] = [];
      if (this.orca.host.has('workspace.list')) {
        const params = this.orca.api.minor >= 7 ? { includeStatus: true } : {};
        let rawWs: unknown;
        try {
          rawWs = await this.orca.host.call('workspace.list', params);
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          if (!this.stopped && this.lifecycleGen === startGen) {
            this.stateMachine.setAdapterHealth('hostApi', 'degraded', now, `workspace.list 失败：${msg}`);
          }
          return false;
        }

        const wsRec = asRecord(rawWs);
        const wsArray = Array.isArray(wsRec?.workspaces) ? wsRec.workspaces : null;
        if (!wsArray) {
          if (!this.stopped && this.lifecycleGen === startGen) {
            this.stateMachine.setAdapterHealth('hostApi', 'degraded', now, 'workspace.list 返回格式异常');
          }
          return false;
        }

        workspaceListSucceeded = true;
        const suffixCounts = new Map<string, number>();
        const suffixCandidates: Array<{ rawSuffix: string; canonicalId: string }> = [];

        for (const rawItem of wsArray) {
          const parsedRow = HostWorkspaceSchema.safeParse(rawItem);
          if (!parsedRow.success) {
            partialErrors.push('部分 workspace.list 记录解析失败');
            continue;
          }
          const w = parsedRow.data;
          const extras = w as Record<string, unknown>;
          if (typeof extras.worktreeId === 'string' && extras.worktreeId !== w.id) {
            this.registerWorkspaceAlias(extras.worktreeId, w.id);
          }
          if (typeof extras.rawWorkspaceId === 'string' && extras.rawWorkspaceId !== w.id) {
            this.registerWorkspaceAlias(extras.rawWorkspaceId, w.id);
          }
          if (w.id.startsWith('identity:')) {
            const parts = w.id.split(':').filter(Boolean);
            const trailing = parts[parts.length - 1];
            if (trailing && trailing !== w.id) {
              suffixCounts.set(trailing, (suffixCounts.get(trailing) ?? 0) + 1);
              suffixCandidates.push({ rawSuffix: trailing, canonicalId: w.id });
            }
          }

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

        // Only register unambiguous trailing IDs from `identity:...` canonical workspace IDs
        for (const candidate of suffixCandidates) {
          if (suffixCounts.get(candidate.rawSuffix) === 1) {
            this.registerWorkspaceAlias(candidate.rawSuffix, candidate.canonicalId);
          }
        }
      }

      if (this.stopped || this.lifecycleGen !== startGen) {
        return false;
      }

      if (workspaceListSucceeded) {
        this.stateMachine.ingestProjectsAndWorkspaces(projects, workspaces, now);
      }

      const agents: PresenceRecord[] = [];
      const failedWorkspaceIds = new Set<string>();
      let globalAgentsReadFailed = false;
      let performedAgentsRead = false;

      if (this.orca.host.has('agents.list')) {
        const supportsWorkspaceId = this.orca.api.minor >= 10;
        const targets: Array<{ workspaceId: string | undefined; projectId: string | null }> =
          supportsWorkspaceId
            ? workspaces.map((w) => ({ workspaceId: w.id, projectId: w.projectId }))
            : [{ workspaceId: undefined, projectId: null }];

        performedAgentsRead = true;

        for (const target of targets) {
          let rawAgents: unknown;
          try {
            rawAgents = await this.orca.host.call(
              'agents.list',
              target.workspaceId ? { workspaceId: target.workspaceId } : {}
            );
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            if (target.workspaceId) {
              failedWorkspaceIds.add(target.workspaceId);
              partialErrors.push(`工作区 ${target.workspaceId} 读取 Agent 失败：${msg}`);
            } else {
              globalAgentsReadFailed = true;
              partialErrors.push(`agents.list 失败：${msg}`);
            }
            continue;
          }

          if (this.stopped || this.lifecycleGen !== startGen) {
            return false;
          }

          const agentsRec = asRecord(rawAgents);
          const agentsArray = Array.isArray(agentsRec?.agents) ? agentsRec.agents : null;
          if (!agentsArray) {
            if (target.workspaceId) {
              failedWorkspaceIds.add(target.workspaceId);
              partialErrors.push(`工作区 ${target.workspaceId} 的 agents.list 格式异常`);
            } else {
              globalAgentsReadFailed = true;
              partialErrors.push('agents.list 返回格式异常');
            }
            continue;
          }

          for (let i = 0; i < agentsArray.length; i += 1) {
            const parsedAgent = HostAgentRowSchema.safeParse(agentsArray[i]);
            if (!parsedAgent.success) {
              partialErrors.push(`工作区 ${target.workspaceId ?? 'focused'} 部分 Agent 记录解析失败`);
              continue;
            }
            const a = parsedAgent.data;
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
              taskId: null,
              taskTitle: a.task?.title ?? null,
              stateStartedAt: a.stateStartedAt ?? now,
              lastSeenAt: now,
              testStatus: 'unknown'
            });
          }
        }
      }

      if (this.stopped || this.lifecycleGen !== startGen) {
        return false;
      }

      // Always reconcile missing agents on a successful poll — including an authoritative empty result
      // (e.g. when the last workspace was removed) — while preserving agents in workspaces that failed to read.
      if (performedAgentsRead && !globalAgentsReadFailed) {
        this.stateMachine.ingestAgents(agents, now, {
          replaceMissing: true,
          preserveWorkspaceIds: failedWorkspaceIds.size > 0 ? failedWorkspaceIds : undefined,
          pollStartSeq
        });
      } else if (!performedAgentsRead && workspaceListSucceeded && workspaces.length === 0) {
        this.stateMachine.ingestAgents([], now, {
          replaceMissing: true,
          pollStartSeq
        });
      }

      if (failedWorkspaceIds.size > 0 || globalAgentsReadFailed || partialErrors.length > 0) {
        this.stateMachine.setAdapterHealth(
          'hostApi',
          'degraded',
          now,
          partialErrors[0] ?? 'Host API 部分数据同步降级'
        );
        return false;
      }

      this.stateMachine.setAdapterHealth('hostApi', 'connected', now);
      return true;
    } catch (error) {
      if (!this.stopped && this.lifecycleGen === startGen) {
        const msg = error instanceof Error ? error.message : String(error);
        this.stateMachine.setAdapterHealth('hostApi', 'degraded', now, msg);
        this.orca.log?.(`[FleetCanvas] Host API sync degraded: ${msg}`);
      }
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

    const canonicalWsId = this.resolveWorkspaceId(req.workspaceId);
    if (canonicalWsId && this.orca.host.has('workspace.open')) {
      try {
        await this.orca.host.call('workspace.open', { workspaceId: canonicalWsId });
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
