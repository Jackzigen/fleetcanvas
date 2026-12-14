import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  CliChildWorkViewSchema,
  CliGateListEnvelopeSchema,
  CliGateRowSchema,
  CliStatusEnvelopeSchema,
  CliSubagentLegacyRowSchema,
  CliWorktreeAgentRowSchema,
  CliWorktreePsEnvelopeSchema,
  CliWorktreePsRowSchema,
  deriveModulePath,
  extractFilePathFromToolInput,
  formatChineseToolAction,
  formatDefaultStateLabel,
  formatModelBadge,
  makeAvatarLabel,
  pickAgentColor,
  type CursorState,
  type DecisionGate,
  type PresenceRecord,
  type ProjectGroup,
  type WorkspaceNode
} from '../types.js';

const execFileAsync = promisify(execFile);

export type CliCommandRunner = (
  binary: string,
  args: string[],
  timeoutMs: number
) => Promise<{ stdout: string; stderr: string }>;

export interface CliPollPayload {
  projects: ProjectGroup[];
  workspaces: WorkspaceNode[];
  agents: PresenceRecord[];
  cursors: CursorState[];
  gateNotesByAgent: Map<string, string>;
  unboundGates: DecisionGate[];
  envelopeValid: boolean;
  partialErrors: string[];
}

export interface OrcaCliAdapterOptions {
  binary?: string;
  intervalMs?: number;
  timeoutMs?: number;
  runner?: CliCommandRunner;
  onData: (payload: CliPollPayload, now: number) => void;
  onUnavailable?: (reason: string, now: number) => void;
  onRecovered?: (now: number) => void;
}

const defaultCliRunner: CliCommandRunner = async (binary, args, timeoutMs) => {
  const { stdout, stderr } = await execFileAsync(binary, args, {
    timeout: timeoutMs,
    maxBuffer: 6 * 1024 * 1024
  });
  return { stdout, stderr };
};

function safeParseJson(raw: string): unknown | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

/**
 * Parses `orca worktree ps --json` (or `orca worktree list --json`) row-by-row
 * with Zod `.passthrough()` so one malformed agent or worktree row degrades locally
 * without dropping healthy records, and reports partial validation errors explicitly.
 */
export function parseOrcaWorktreePsPayload(rawJson: unknown, now = Date.now()): CliPollPayload {
  const parsedEnvelope = CliWorktreePsEnvelopeSchema.safeParse(rawJson);
  const rawRows = parsedEnvelope.success
    ? parsedEnvelope.data.result?.worktrees ?? parsedEnvelope.data.worktrees
    : undefined;

  if (!parsedEnvelope.success || !Array.isArray(rawRows)) {
    return {
      projects: [],
      workspaces: [],
      agents: [],
      cursors: [],
      gateNotesByAgent: new Map(),
      unboundGates: [],
      envelopeValid: false,
      partialErrors: ['worktree ps 顶层结构校验失败']
    };
  }

  const projectMap = new Map<string, ProjectGroup>();
  const workspaces: WorkspaceNode[] = [];
  const agents: PresenceRecord[] = [];
  const cursors: CursorState[] = [];
  const partialErrors: string[] = [];

  for (let i = 0; i < rawRows.length; i += 1) {
    const parsedRow = CliWorktreePsRowSchema.safeParse(rawRows[i]);
    if (!parsedRow.success) {
      partialErrors.push(`第 ${i + 1} 条 worktree 记录校验失败，已跳过`);
      continue;
    }
    const row = parsedRow.data;

    const workspaceId = row.worktreeId ?? row.id ?? `cli-ws-${i}`;
    const workspacePath = row.path ?? '';
    const projectName =
      row.repo?.trim() ||
      (workspacePath ? path.basename(path.dirname(workspacePath)) : '') ||
      '未命名项目';
    const projectId = row.repoId ?? `proj:${projectName}`;
    const kind = row.workspaceKind === 'folder-workspace' ? 'folder' : 'worktree';

    if (!projectMap.has(projectId)) {
      projectMap.set(projectId, {
        id: projectId,
        name: projectName,
        path: workspacePath ? path.dirname(workspacePath) : '',
        hostId: row.hostId ?? 'local',
        kind: kind === 'folder' ? 'folder' : 'git'
      });
    }

    const wsName =
      row.displayName?.trim() ||
      row.name?.trim() ||
      row.branch?.trim() ||
      (workspacePath ? path.basename(workspacePath) : workspaceId);

    workspaces.push({
      id: workspaceId,
      projectId,
      projectName,
      name: wsName,
      path: workspacePath,
      branch: row.branch ?? null,
      kind,
      hostId: row.hostId ?? 'local',
      repoKey: null,
      isGitRepo: kind === 'worktree',
      dirtyFiles: [],
      modules: [],
      testStatus: 'unknown',
      lastActivityAt: row.lastActivityAt ?? null
    });

    for (let j = 0; j < row.agents.length; j += 1) {
      const parsedAgent = CliWorktreeAgentRowSchema.safeParse(row.agents[j]);
      if (!parsedAgent.success) {
        partialErrors.push(`工作区 ${workspaceId} 第 ${j + 1} 条 Agent 记录校验失败，已跳过`);
        continue;
      }
      const a = parsedAgent.data;

      const agentId = a.orcaSessionId ?? a.paneKey ?? `${workspaceId}:agent:${j}`;
      const agentKind = a.agentType ?? 'agent';
      const displayName =
        a.displayName?.trim() ||
        a.orchestration?.displayName?.trim() ||
        a.conversationName?.trim() ||
        `${formatModelBadge(agentKind)} #${j + 1}`;
      const taskId = a.orchestration?.taskId ?? a.taskId ?? null;
      const taskTitle = a.taskTitle ?? a.orchestration?.taskTitle ?? null;

      agents.push({
        id: agentId,
        name: displayName,
        agentKind,
        modelBadge: formatModelBadge(agentKind),
        color: pickAgentColor(agentId, agentKind),
        avatarLabel: makeAvatarLabel(displayName),
        state: a.state,
        workspaceId,
        projectId,
        terminalId: a.address ?? null,
        paneKey: a.paneKey ?? null,
        parentAgentId: a.parentPaneKey ?? null,
        taskId,
        taskTitle,
        stateStartedAt: a.stateStartedAt ?? now,
        lastSeenAt: a.updatedAt ?? now,
        testStatus: 'unknown'
      });

      const filePath = extractFilePathFromToolInput(a.toolInput, workspacePath);
      const actionLabel =
        a.state === 'waiting' || a.state === 'blocked'
          ? formatDefaultStateLabel(a.state)
          : a.toolName || filePath
            ? formatChineseToolAction(a.toolName ?? null, filePath)
            : taskTitle
              ? `任务：${taskTitle}`
              : formatDefaultStateLabel(a.state);

      cursors.push({
        agentId,
        workspaceId,
        modulePath: deriveModulePath(filePath),
        filePath,
        lineDelta: null,
        actionLabel,
        toolName: a.toolName ?? null,
        updatedAt: a.updatedAt ?? now
      });

      // Prefer Orca's canonical `children` view (including an explicit empty list) over legacy `subagents`
      if (a.children !== undefined) {
        for (let k = 0; k < a.children.length; k += 1) {
          const parsedChild = CliChildWorkViewSchema.safeParse(a.children[k]);
          if (!parsedChild.success) {
            partialErrors.push(`Agent ${agentId} 第 ${k + 1} 条 children 记录校验失败，已跳过`);
            continue;
          }
          const child = parsedChild.data;
          const childId = child.id;
          const childName =
            child.name?.trim() ||
            child.description?.trim().slice(0, 28) ||
            `子代理 #${k + 1}`;
          const childFilePath =
            extractFilePathFromToolInput(child.operation?.input, workspacePath) ?? filePath;
          const childTool = child.operation?.toolName ?? null;
          const childState = child.membership === 'settled' && child.state === 'working'
            ? 'done'
            : child.state;

          agents.push({
            id: childId,
            name: childName,
            agentKind: child.agentType ?? 'subagent',
            modelBadge: child.agentType ? formatModelBadge(child.agentType) : '子代理',
            color: pickAgentColor(childId, 'subagent'),
            avatarLabel: makeAvatarLabel(childName),
            state: childState,
            workspaceId,
            projectId,
            terminalId: a.address ?? null,
            paneKey: a.paneKey ?? null,
            parentAgentId: child.parentChildWorkId ?? agentId,
            taskId: child.providerId ?? null,
            taskTitle: child.description ?? null,
            stateStartedAt: child.firstObservedAt ?? now,
            lastSeenAt: child.observedAt ?? now,
            testStatus: 'unknown'
          });
          cursors.push({
            agentId: childId,
            workspaceId,
            modulePath: deriveModulePath(childFilePath),
            filePath: childFilePath,
            lineDelta: null,
            actionLabel: childTool
              ? formatChineseToolAction(childTool, childFilePath)
              : formatDefaultStateLabel(childState),
            toolName: childTool,
            updatedAt: child.observedAt ?? now
          });
        }
      } else if (Array.isArray(a.subagents)) {
        for (let k = 0; k < a.subagents.length; k += 1) {
          const parsedSub = CliSubagentLegacyRowSchema.safeParse(a.subagents[k]);
          if (!parsedSub.success) {
            partialErrors.push(`Agent ${agentId} 第 ${k + 1} 条 subagents 记录校验失败，已跳过`);
            continue;
          }
          const sub = parsedSub.data;
          const subId = sub.id ?? `${agentId}:sub:${k}`;
          const subName = sub.name?.trim() || sub.title?.trim() || `子代理 #${k + 1}`;
          agents.push({
            id: subId,
            name: subName,
            agentKind: 'subagent',
            modelBadge: '子代理',
            color: pickAgentColor(subId, 'subagent'),
            avatarLabel: makeAvatarLabel(subName),
            state: sub.state,
            workspaceId,
            projectId,
            terminalId: a.address ?? null,
            paneKey: a.paneKey ?? null,
            parentAgentId: agentId,
            taskId: null,
            taskTitle: sub.title ?? null,
            stateStartedAt: now,
            lastSeenAt: now,
            testStatus: 'unknown'
          });
          cursors.push({
            agentId: subId,
            workspaceId,
            modulePath: deriveModulePath(filePath),
            filePath,
            lineDelta: null,
            actionLabel: sub.toolName
              ? formatChineseToolAction(sub.toolName, filePath)
              : formatDefaultStateLabel(sub.state),
            toolName: sub.toolName ?? null,
            updatedAt: now
          });
        }
      }
    }
  }

  return {
    projects: Array.from(projectMap.values()),
    workspaces,
    agents,
    cursors,
    gateNotesByAgent: new Map(),
    unboundGates: [],
    envelopeValid: true,
    partialErrors
  };
}

/**
 * Tier 1B Adapter: polls `orca status --json` and `orca worktree ps --json`
 * (falling back to `orca worktree list --json`), tolerating missing CLI or Orca restarts.
 */
export class OrcaCliAdapter {
  private readonly binary: string;
  private readonly intervalMs: number;
  private readonly timeoutMs: number;
  private readonly runner: CliCommandRunner;
  private readonly onData: OrcaCliAdapterOptions['onData'];
  private readonly onUnavailable?: OrcaCliAdapterOptions['onUnavailable'];
  private readonly onRecovered?: OrcaCliAdapterOptions['onRecovered'];

  private timer: NodeJS.Timeout | null = null;
  private inFlight = false;
  private stopped = false;
  private wasUnavailable = false;

  constructor(options: OrcaCliAdapterOptions) {
    this.binary = options.binary ?? 'orca';
    this.intervalMs = options.intervalMs ?? 2500;
    this.timeoutMs = options.timeoutMs ?? 4000;
    this.runner = options.runner ?? defaultCliRunner;
    this.onData = options.onData;
    this.onUnavailable = options.onUnavailable;
    this.onRecovered = options.onRecovered;
  }

  async pollOnce(now = Date.now()): Promise<CliPollPayload | null> {
    if (this.inFlight || this.stopped) return null;
    this.inFlight = true;

    try {
      // 1. Check Orca readiness (best-effort; some environments skip directly to worktree ps)
      const statusResult = await this.runner(this.binary, ['status', '--json'], this.timeoutMs)
        .then((res) => ({ ok: true as const, raw: safeParseJson(res.stdout) }))
        .catch((err: unknown) => ({ ok: false as const, err }));

      if (this.stopped) return null;

      if (!statusResult.ok) {
        const message =
          statusResult.err instanceof Error ? statusResult.err.message : String(statusResult.err);
        this.wasUnavailable = true;
        this.onUnavailable?.(`Orca CLI 暂不可用：${message}`, now);
        return null;
      }

      if (statusResult.raw !== null) {
        const parsedStatus = CliStatusEnvelopeSchema.safeParse(statusResult.raw);
        if (parsedStatus.success && parsedStatus.data.result?.ready === false) {
          this.wasUnavailable = true;
          this.onUnavailable?.('Orca 运行时尚未就绪，等待恢复中', now);
          return null;
        }
      }

      // 2. Fetch worktrees + embedded agent roster via `orca worktree ps --json`
      let worktreeJson: unknown = null;
      try {
        const psRes = await this.runner(
          this.binary,
          ['worktree', 'ps', '--limit', '100', '--json'],
          this.timeoutMs
        );
        worktreeJson = safeParseJson(psRes.stdout);
      } catch {
        // Fallback to `orca worktree list --json` on older Orca releases
        const listRes = await this.runner(
          this.binary,
          ['worktree', 'list', '--limit', '100', '--json'],
          this.timeoutMs
        );
        worktreeJson = safeParseJson(listRes.stdout);
      }

      if (this.stopped) return null;

      if (worktreeJson === null) {
        this.wasUnavailable = true;
        this.onUnavailable?.('Orca CLI 返回了无法解析的 JSON，已安全降级', now);
        return null;
      }

      const payload = parseOrcaWorktreePsPayload(worktreeJson, now);
      if (!payload.envelopeValid) {
        this.wasUnavailable = true;
        this.onUnavailable?.('Orca CLI worktree ps 返回结构异常，已保留上次有效状态', now);
        return null;
      }

      // 3. Optional orchestration gates enrichment (matches Orca `gate-handlers.ts`: { id, taskId, status, question, options })
      try {
        const gateRes = await this.runner(
          this.binary,
          ['orchestration', 'gate-list', '--json'],
          Math.min(this.timeoutMs, 2000)
        );
        const gateRaw = safeParseJson(gateRes.stdout);
        const parsedGates = CliGateListEnvelopeSchema.safeParse(gateRaw);
        if (parsedGates.success) {
          const rawGates = parsedGates.data.result?.gates ?? parsedGates.data.gates ?? [];
          for (let idx = 0; idx < rawGates.length; idx += 1) {
            const parsedGate = CliGateRowSchema.safeParse(rawGates[idx]);
            if (!parsedGate.success) {
              payload.partialErrors.push(`第 ${idx + 1} 条 gate 记录校验失败`);
              continue;
            }
            const g = parsedGate.data;
            const status = (g.status ?? '').toLowerCase();
            if (!g.question || status === 'resolved' || status === 'closed') {
              continue;
            }

            const taskId = g.taskId ?? g.task_id ?? null;
            const matchedAgent = payload.agents.find(
              (a) =>
                (taskId && a.taskId === taskId) ||
                (g.terminalId && (a.terminalId === g.terminalId || a.id === g.terminalId)) ||
                (g.workerId &&
                  (a.id === g.workerId || a.paneKey === g.workerId || a.terminalId === g.workerId))
            );

            if (matchedAgent) {
              payload.gateNotesByAgent.set(matchedAgent.id, g.question);
              if (taskId) {
                payload.gateNotesByAgent.set(taskId, g.question);
              }
              if (g.terminalId) {
                payload.gateNotesByAgent.set(g.terminalId, g.question);
              }
              if (matchedAgent.state !== 'waiting' && matchedAgent.state !== 'blocked') {
                const ws = payload.workspaces.find((w) => w.id === matchedAgent.workspaceId);
                payload.unboundGates.push({
                  id: `gate:orch:${g.id ?? taskId ?? idx}`,
                  agentId: matchedAgent.id,
                  agentName: matchedAgent.name,
                  agentColor: matchedAgent.color,
                  modelBadge: matchedAgent.modelBadge,
                  workspaceId: matchedAgent.workspaceId,
                  workspaceName: ws?.name ?? '编排任务',
                  branch: ws?.branch ?? null,
                  terminalId: matchedAgent.terminalId,
                  state: 'waiting',
                  reason: g.question,
                  waitingSince: g.createdAt ?? now,
                  actionHint: '请在 Orca 终端或编排控制面处理该审批门控'
                });
              }
            } else {
              // Surface unbound orchestration gate explicitly instead of silently dropping it
              const label = taskId ? `编排任务 ${taskId}` : '未绑定编排审批';
              payload.unboundGates.push({
                id: `gate:orch:${g.id ?? taskId ?? idx}`,
                agentId: taskId ? `task:${taskId}` : `gate:${g.id ?? idx}`,
                agentName: label,
                agentColor: '#D97706',
                modelBadge: '编排门控',
                workspaceId: null,
                workspaceName: '未关联具体工作区',
                branch: null,
                terminalId: g.terminalId ?? null,
                state: 'waiting',
                reason: g.question,
                waitingSince: g.createdAt ?? now,
                actionHint: '请在 Orca CLI 执行 gate-resolve 处理'
              });
            }
          }
        }
      } catch {
        // No active orchestration run — totally normal.
      }

      if (this.stopped) return null;

      if (this.wasUnavailable) {
        this.wasUnavailable = false;
        this.onRecovered?.(now);
      }

      this.onData(payload, now);
      return payload;
    } catch (error) {
      if (!this.stopped) {
        const message = error instanceof Error ? error.message : String(error);
        this.wasUnavailable = true;
        this.onUnavailable?.(`Orca CLI 轮询失败：${message}`, now);
      }
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  start(): void {
    if (this.timer) return;
    this.stopped = false;
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
