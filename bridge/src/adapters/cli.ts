import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  CliGateListEnvelopeSchema,
  CliStatusEnvelopeSchema,
  CliWorktreePsEnvelopeSchema,
  deriveModulePath,
  extractFilePathFromToolInput,
  formatChineseToolAction,
  formatDefaultStateLabel,
  formatModelBadge,
  makeAvatarLabel,
  pickAgentColor,
  type CursorState,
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
 * Parses `orca worktree ps --json` (or `orca worktree list --json`) leniently
 * with Zod `.passthrough()` so upstream field changes degrade instead of crashing.
 */
export function parseOrcaWorktreePsPayload(rawJson: unknown, now = Date.now()): CliPollPayload {
  const parsed = CliWorktreePsEnvelopeSchema.safeParse(rawJson);
  const rows = parsed.success
    ? parsed.data.result?.worktrees ?? parsed.data.worktrees ?? []
    : [];

  const projectMap = new Map<string, ProjectGroup>();
  const workspaces: WorkspaceNode[] = [];
  const agents: PresenceRecord[] = [];
  const cursors: CursorState[] = [];

  for (let i = 0; i < rows.length; i += 1) {
    const row = rows[i];
    if (!row) continue;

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
      const a = row.agents[j];
      if (!a) continue;

      const agentId = a.orcaSessionId ?? a.paneKey ?? `${workspaceId}:agent:${j}`;
      const agentKind = a.agentType ?? 'agent';
      const displayName =
        a.displayName?.trim() ||
        a.conversationName?.trim() ||
        `${formatModelBadge(agentKind)} #${j + 1}`;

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
        taskTitle: a.taskTitle ?? null,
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
            : a.taskTitle
              ? `任务：${a.taskTitle}`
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

      // Emit subagents if reported by Orca CLI
      if (Array.isArray(a.subagents)) {
        for (let k = 0; k < a.subagents.length; k += 1) {
          const sub = a.subagents[k];
          if (!sub) continue;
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
    gateNotesByAgent: new Map()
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
    if (this.inFlight) return null;
    this.inFlight = true;

    try {
      // 1. Check Orca readiness (best-effort; some environments skip directly to worktree ps)
      const statusResult = await this.runner(this.binary, ['status', '--json'], this.timeoutMs)
        .then((res) => ({ ok: true as const, raw: safeParseJson(res.stdout) }))
        .catch((err: unknown) => ({ ok: false as const, err }));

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

      if (worktreeJson === null) {
        this.wasUnavailable = true;
        this.onUnavailable?.('Orca CLI 返回了无法解析的 JSON，已安全降级', now);
        return null;
      }

      const payload = parseOrcaWorktreePsPayload(worktreeJson, now);

      // 3. Optional orchestration gates enrichment (silently ignored when no Run is bound)
      try {
        const gateRes = await this.runner(
          this.binary,
          ['orchestration', 'gate-list', '--json'],
          Math.min(this.timeoutMs, 2000)
        );
        const gateRaw = safeParseJson(gateRes.stdout);
        const parsedGates = CliGateListEnvelopeSchema.safeParse(gateRaw);
        if (parsedGates.success) {
          const gates = parsedGates.data.result?.gates ?? parsedGates.data.gates ?? [];
          for (const g of gates) {
            const key = g.terminalId ?? g.workerId;
            if (key && g.question && g.status !== 'resolved') {
              payload.gateNotesByAgent.set(key, g.question);
            }
          }
        }
      } catch {
        // No active orchestration run — totally normal.
      }

      if (this.wasUnavailable) {
        this.wasUnavailable = false;
        this.onRecovered?.(now);
      }

      this.onData(payload, now);
      return payload;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.wasUnavailable = true;
      this.onUnavailable?.(`Orca CLI 轮询失败：${message}`, now);
      return null;
    } finally {
      this.inFlight = false;
    }
  }

  start(): void {
    if (this.timer) return;
    void this.pollOnce();
    this.timer = setInterval(() => {
      void this.pollOnce();
    }, this.intervalMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
