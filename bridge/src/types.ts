import { z } from 'zod';

/**
 * Core domain types & lenient Zod (.passthrough()) anti-corruption schemas
 * for FleetCanvas. External payloads from Orca Host API / CLI / Git are always
 * parsed tolerantly so upstream field additions or omissions never crash Bridge.
 */

export type AgentState = 'working' | 'blocked' | 'waiting' | 'done' | 'disconnected';
export type TestBadgeStatus = 'unknown' | 'running' | 'passed' | 'failed';
export type BridgeMode = 'demo' | 'watch' | 'plugin';

export interface LineDelta {
  added: number;
  removed: number;
}

export interface GitFileChange {
  filePath: string;
  renamedFrom?: string;
  statusCode: string;
  added: number;
  removed: number;
  staged: boolean;
  untracked: boolean;
}

export interface ProjectGroup {
  id: string;
  name: string;
  path: string;
  hostId: string | null;
  kind: 'git' | 'folder';
}

export interface WorkspaceNode {
  id: string;
  projectId: string;
  projectName: string;
  name: string;
  path: string;
  branch: string | null;
  kind: 'worktree' | 'folder';
  hostId: string | null;
  repoKey: string | null;
  worktreeKey?: string | null;
  isGitRepo: boolean;
  dirtyFiles: GitFileChange[];
  modules: string[];
  testStatus: TestBadgeStatus;
  lastActivityAt: number | null;
  scanStale?: boolean;
  lastScanError?: string | null;
}

export interface PresenceRecord {
  id: string;
  name: string;
  agentKind: string;
  modelBadge: string;
  color: string;
  avatarLabel: string;
  state: AgentState;
  workspaceId: string | null;
  projectId: string | null;
  terminalId: string | null;
  paneKey: string | null;
  parentAgentId: string | null;
  taskId?: string | null;
  taskTitle: string | null;
  stateStartedAt: number;
  lastSeenAt: number;
  testStatus: TestBadgeStatus;
}

export interface CursorState {
  agentId: string;
  workspaceId: string | null;
  modulePath: string | null;
  filePath: string | null;
  lineDelta: LineDelta | null;
  actionLabel: string;
  toolName: string | null;
  updatedAt: number;
}

export interface ConflictParticipant {
  agentId: string;
  agentName: string;
  workspaceId: string;
  workspaceName: string;
  branch: string | null;
}

export interface FileConflict {
  id: string;
  repoKey: string;
  filePath: string;
  severity: 'warning' | 'critical';
  participants: ConflictParticipant[];
  detectedAt: number;
  lastSeenAt: number;
}

export interface DecisionGate {
  id: string;
  agentId: string;
  agentName: string;
  agentColor: string;
  modelBadge: string;
  workspaceId: string | null;
  workspaceName: string;
  branch: string | null;
  terminalId: string | null;
  state: 'waiting' | 'blocked';
  reason: string;
  waitingSince: number;
  actionHint: string;
}

export interface HandoffPulse {
  id: string;
  fromAgentId: string;
  toAgentId: string;
  label: string;
  createdAt: number;
}

export interface ActivityEvent {
  id: string;
  timestamp: number;
  kind: 'agent' | 'file' | 'conflict' | 'gate' | 'test' | 'system';
  agentId?: string;
  workspaceId?: string;
  message: string;
}

export interface AdapterHealthStatus {
  status: 'idle' | 'connected' | 'degraded' | 'unavailable';
  lastSuccessAt: number | null;
  lastError: string | null;
}

export interface CollabStats {
  totalAgents: number;
  workingCount: number;
  waitingCount: number;
  blockedCount: number;
  doneCount: number;
  disconnectedCount: number;
  conflictCount: number;
  dirtyFileCount: number;
}

export interface CollabSnapshot {
  version: number;
  bootId?: string;
  timestamp: number;
  mode: BridgeMode;
  sourceHealth: {
    hostApi: AdapterHealthStatus;
    cli: AdapterHealthStatus;
    gitScan: AdapterHealthStatus;
  };
  projects: ProjectGroup[];
  workspaces: WorkspaceNode[];
  agents: PresenceRecord[];
  cursors: CursorState[];
  conflicts: FileConflict[];
  gates: DecisionGate[];
  handoffs: HandoffPulse[];
  activities: ActivityEvent[];
  stats: CollabStats;
}

// ============================================================================
// Lenient External Zod Schemas (ALL .passthrough() for upstream resilience)
// ============================================================================

export const ExternalAgentStateSchema = z
  .string()
  .optional()
  .transform((raw): AgentState => {
    switch (raw) {
      case 'working':
      case 'running':
      case 'active':
      case 'monitoring':
        return 'working';
      case 'blocked':
      case 'permission':
        return 'blocked';
      case 'waiting':
      case 'needs_input':
      case 'input_required':
        return 'waiting';
      case 'done':
      case 'idle':
      case 'completed':
        return 'done';
      case 'disconnected':
      case 'offline':
      case 'unverifiable':
        return 'disconnected';
      default:
        return 'disconnected';
    }
  });

export const HostProjectSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().optional(),
    kind: z.enum(['git', 'folder']).optional(),
    hostId: z.string().nullable().optional(),
    path: z.string().optional(),
    hidden: z.boolean().optional()
  })
  .passthrough();

export const HostProjectListSchema = z
  .object({
    projects: z.array(HostProjectSchema).optional().default([]),
    truncated: z.boolean().optional().default(false)
  })
  .passthrough();

export const HostWorkspaceStatusSchema = z
  .object({
    state: z.string().optional(),
    unread: z.boolean().optional(),
    terminalCount: z.number().optional(),
    lastActivityAt: z.number().nullable().optional()
  })
  .passthrough();

export const HostWorkspaceSchema = z
  .object({
    id: z.string().min(1),
    kind: z.enum(['worktree', 'folder']).optional().default('worktree'),
    name: z.string().optional(),
    project: z.string().nullable().optional(),
    projectId: z.string().nullable().optional(),
    path: z.string().optional().default(''),
    branch: z.string().nullable().optional(),
    hostId: z.string().nullable().optional(),
    status: HostWorkspaceStatusSchema.optional()
  })
  .passthrough();

export const HostWorkspaceListSchema = z
  .object({
    workspaces: z.array(HostWorkspaceSchema).optional().default([]),
    truncated: z.boolean().optional().default(false)
  })
  .passthrough();

export const HostAgentRowSchema = z
  .object({
    terminalId: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    agent: z.string().nullable().optional(),
    state: ExternalAgentStateSchema,
    stateStartedAt: z.number().optional(),
    sessionId: z.string().nullable().optional(),
    task: z
      .object({
        title: z.string().optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

export const HostAgentsListSchema = z
  .object({
    agents: z.array(HostAgentRowSchema).optional().default([])
  })
  .passthrough();

export const HostAgentStatusChangedSchema = z
  .object({
    workspaceId: z.string().nullable().optional(),
    workspaceListId: z.string().nullable().optional(),
    paneKey: z.string().optional(),
    terminalId: z.string().nullable().optional(),
    title: z.string().nullable().optional(),
    agent: z.string().nullable().optional(),
    state: ExternalAgentStateSchema,
    receivedAt: z.number().optional(),
    sessionId: z.string().nullable().optional(),
    mainAgent: z
      .object({
        state: ExternalAgentStateSchema,
        outcome: z.string().optional(),
        stateStartedAt: z.number().optional()
      })
      .passthrough()
      .optional()
  })
  .passthrough();

export const HostWorkspaceEventSchema = z
  .object({
    workspaceId: z.string().min(1).optional(),
    workspaceListId: z.string().min(1).optional(),
    kind: z.enum(['worktree', 'folder']).optional(),
    path: z.string().optional(),
    branch: z.string().optional()
  })
  .passthrough();

export const HostToolHookSchema = z
  .object({
    agent: z.string().optional().default('agent'),
    workspaceId: z.string().nullable().optional(),
    terminalId: z.string().nullable().optional(),
    tool: z.string().optional().default('tool'),
    input: z.unknown().optional(),
    output: z.unknown().optional(),
    callId: z.string().optional()
  })
  .passthrough();

// Tier 1B: Orca CLI --json lenient schemas (matches src/shared/worktree/catalog/runtime-worktree-contracts.ts)

export const CliChildWorkViewSchema = z
  .object({
    id: z.string().min(1),
    providerId: z.string().optional(),
    kind: z.string().optional(),
    name: z.string().optional(),
    description: z.string().optional(),
    agentType: z.string().optional(),
    state: ExternalAgentStateSchema,
    membership: z.string().optional(),
    operation: z
      .object({
        toolName: z.string().optional(),
        input: z.string().optional()
      })
      .passthrough()
      .optional(),
    parentChildWorkId: z.string().optional(),
    firstObservedAt: z.number().optional(),
    observedAt: z.number().optional()
  })
  .passthrough();

export const CliWorktreeAgentRowSchema = z
  .object({
    paneKey: z.string().optional(),
    address: z.string().optional(),
    orcaSessionId: z.string().nullable().optional(),
    parentPaneKey: z.string().nullable().optional(),
    state: ExternalAgentStateSchema,
    agentType: z.string().nullable().optional(),
    prompt: z.string().optional(),
    taskId: z.string().nullable().optional(),
    taskTitle: z.string().nullable().optional(),
    displayName: z.string().nullable().optional(),
    conversationName: z.string().optional(),
    toolName: z.string().nullable().optional(),
    toolInput: z.string().nullable().optional(),
    stateStartedAt: z.number().optional(),
    updatedAt: z.number().optional(),
    orchestration: z
      .object({
        taskId: z.string().optional(),
        dispatchId: z.string().optional(),
        taskTitle: z.string().optional(),
        displayName: z.string().optional()
      })
      .passthrough()
      .nullable()
      .optional(),
    children: z.array(z.unknown()).optional(),
    subagents: z.array(z.unknown()).optional()
  })
  .passthrough();

export const CliSubagentLegacyRowSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    title: z.string().optional(),
    state: ExternalAgentStateSchema,
    toolName: z.string().nullable().optional()
  })
  .passthrough();

export const CliWorktreePsRowSchema = z
  .object({
    workspaceKind: z.string().optional(),
    worktreeId: z.string().optional(),
    id: z.string().optional(),
    repoId: z.string().optional(),
    repo: z.string().optional(),
    path: z.string().optional().default(''),
    branch: z.string().nullable().optional(),
    displayName: z.string().optional(),
    name: z.string().optional(),
    hostId: z.string().nullable().optional(),
    lastActivityAt: z.number().nullable().optional(),
    status: z.unknown().optional(),
    agents: z.array(z.unknown()).optional().default([])
  })
  .passthrough();

export const CliWorktreePsEnvelopeSchema = z
  .object({
    ok: z.boolean().optional(),
    result: z
      .object({
        worktrees: z.array(z.unknown()).optional().default([])
      })
      .passthrough()
      .optional(),
    worktrees: z.array(z.unknown()).optional()
  })
  .passthrough();

export const CliStatusEnvelopeSchema = z
  .object({
    ok: z.boolean().optional(),
    result: z
      .object({
        ready: z.boolean().optional(),
        running: z.boolean().optional(),
        version: z.string().optional()
      })
      .passthrough()
      .optional()
  })
  .passthrough();

export const CliGateRowSchema = z
  .object({
    id: z.string().optional(),
    taskId: z.string().optional(),
    task_id: z.string().optional(),
    question: z.string().optional(),
    options: z.unknown().optional(),
    status: z.string().optional(),
    createdAt: z.number().optional(),
    workerId: z.string().optional(),
    terminalId: z.string().optional()
  })
  .passthrough();

export const CliGateListEnvelopeSchema = z
  .object({
    ok: z.boolean().optional(),
    result: z
      .object({
        gates: z.array(z.unknown()).optional().default([])
      })
      .passthrough()
      .optional(),
    gates: z.array(z.unknown()).optional()
  })
  .passthrough();

// ============================================================================
// Presentation & Parsing Helpers (Simplified Chinese labels, Figma palette)
// ============================================================================

const FIGMA_AGENT_PALETTE = [
  '#2563EB', // Royal Blue (Claude)
  '#7C3AED', // Vivid Violet (Codex)
  '#059669', // Emerald (Antigravity)
  '#EA580C', // Warm Orange (Subagent)
  '#DB2777', // Rose Pink (Gemini)
  '#0891B2', // Cyan
  '#4F46E5', // Indigo
  '#D97706', // Amber
  '#0D9488', // Teal
  '#BE123C'  // Crimson
] as const;

export function pickAgentColor(seed: string, agentKind?: string | null): string {
  const normalized = (agentKind ?? '').toLowerCase();
  if (normalized.includes('claude')) return '#2563EB';
  if (normalized.includes('codex')) return '#7C3AED';
  if (normalized.includes('antigravity') || normalized.includes('agy')) return '#059669';
  if (normalized.includes('subagent')) return '#EA580C';
  if (normalized.includes('gemini')) return '#DB2777';

  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return FIGMA_AGENT_PALETTE[hash % FIGMA_AGENT_PALETTE.length] ?? '#2563EB';
}

export function formatModelBadge(agentKind?: string | null): string {
  const kind = (agentKind ?? '').trim().toLowerCase();
  if (!kind) return 'Agent';
  if (kind.includes('claude')) return 'Claude';
  if (kind.includes('codex')) return 'Codex';
  if (kind.includes('antigravity') || kind.includes('agy')) return 'Agy';
  if (kind.includes('gemini')) return 'Gemini';
  if (kind.includes('cursor')) return 'Cursor';
  if (kind.includes('subagent')) return '子代理';
  if (kind.includes('hermes')) return 'Hermes';
  if (kind.includes('opencode')) return 'OpenCode';
  if (kind.includes('copilot')) return 'Copilot';
  return kind.slice(0, 12);
}

export function makeAvatarLabel(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return 'AI';
  const parts = cleaned.split(/[\s\-_/]+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0]?.[0] ?? '';
    const second = parts[1]?.[0] ?? '';
    return `${first}${second}`.toUpperCase();
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function normalizeRelativePath(rawPath: string, workspaceRoot?: string): string {
  let cleaned = rawPath.trim().replace(/\\/g, '/');
  if (workspaceRoot) {
    const normalizedRoot = workspaceRoot.replace(/\\/g, '/').replace(/\/+$/, '');
    if (normalizedRoot && cleaned.startsWith(`${normalizedRoot}/`)) {
      cleaned = cleaned.slice(normalizedRoot.length + 1);
    }
  }
  return cleaned.replace(/^\.\//, '').replace(/^\/+/, '');
}

export function deriveModulePath(filePath: string | null): string | null {
  if (!filePath) return null;
  const parts = filePath.split('/').filter(Boolean);
  if (parts.length <= 1) return '.';
  if (parts.length === 2) return parts[0] ?? '.';
  return `${parts[0]}/${parts[1]}`;
}

export function extractFilePathFromToolInput(
  input: unknown,
  workspaceRoot?: string
): string | null {
  if (!input) return null;
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return extractFilePathFromToolInput(parsed, workspaceRoot);
    } catch {
      const match = trimmed.match(/([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})/);
      return match?.[1] ? normalizeRelativePath(match[1], workspaceRoot) : null;
    }
  }
  if (typeof input === 'object') {
    const record = input as Record<string, unknown>;
    const candidateKeys = [
      'file_path',
      'filePath',
      'path',
      'Path',
      'target_file',
      'TargetFile',
      'file',
      'filename',
      'filepath'
    ];
    for (const key of candidateKeys) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) {
        return normalizeRelativePath(value, workspaceRoot);
      }
    }
  }
  return null;
}

export function formatChineseToolAction(
  toolName: string | null,
  filePath: string | null,
  lineDelta?: LineDelta | null
): string {
  const shortFile = filePath ? filePath.split('/').pop() ?? filePath : null;
  const deltaSuffix =
    lineDelta && (lineDelta.added > 0 || lineDelta.removed > 0)
      ? ` (+${lineDelta.added} -${lineDelta.removed})`
      : '';
  const tool = (toolName ?? '').toLowerCase();

  if (
    tool.includes('edit') ||
    tool.includes('write') ||
    tool.includes('patch') ||
    tool.includes('replace')
  ) {
    return shortFile ? `正在改 ${shortFile}${deltaSuffix}` : '正在修改代码文件';
  }
  if (
    tool.includes('read') ||
    tool.includes('view') ||
    tool.includes('grep') ||
    tool.includes('glob') ||
    tool.includes('search')
  ) {
    return shortFile ? `正在查阅 ${shortFile}` : '正在检索代码上下文';
  }
  if (
    tool.includes('test') ||
    tool.includes('vitest') ||
    tool.includes('jest') ||
    tool.includes('pytest')
  ) {
    return '正在运行单元测试...';
  }
  if (tool.includes('bash') || tool.includes('shell') || tool.includes('command')) {
    return shortFile ? `执行命令处理 ${shortFile}` : '正在执行终端命令';
  }
  if (shortFile) {
    return `处理中：${shortFile}${deltaSuffix}`;
  }
  return '正在协作开发中';
}

export function formatDefaultStateLabel(state: AgentState): string {
  switch (state) {
    case 'working':
      return '正在开发中';
    case 'waiting':
      return '举手：等待你的确认';
    case 'blocked':
      return '卡在审批：等你拍板';
    case 'done':
      return '本轮任务已完成';
    case 'disconnected':
      return '连接已断开，等待恢复';
  }
}
