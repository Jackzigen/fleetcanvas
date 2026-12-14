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

export interface WorkspaceNodeData {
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
  workspaces: WorkspaceNodeData[];
  agents: PresenceRecord[];
  cursors: CursorState[];
  conflicts: FileConflict[];
  gates: DecisionGate[];
  handoffs: HandoffPulse[];
  activities: ActivityEvent[];
  stats: CollabStats;
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidAdapterHealth(value: unknown): value is AdapterHealthStatus {
  if (!isObjectRecord(value)) return false;
  return (
    (value.status === 'idle' ||
      value.status === 'connected' ||
      value.status === 'degraded' ||
      value.status === 'unavailable') &&
    (value.lastSuccessAt === null || typeof value.lastSuccessAt === 'number') &&
    (value.lastError === null || typeof value.lastError === 'string')
  );
}

/**
 * Runtime structural validator for incoming Bridge HTTP / WS / SSE snapshot payloads.
 * Rejects malformed or partial payloads before they can throw inside React rendering.
 */
export function isValidCollabSnapshot(value: unknown): value is CollabSnapshot {
  if (!isObjectRecord(value)) return false;
  if (typeof value.version !== 'number' || !Number.isFinite(value.version)) return false;
  if (typeof value.timestamp !== 'number' || !Number.isFinite(value.timestamp)) return false;
  if (value.mode !== 'demo' && value.mode !== 'watch' && value.mode !== 'plugin') return false;
  if (value.bootId !== undefined && typeof value.bootId !== 'string') return false;

  if (!isObjectRecord(value.sourceHealth)) return false;
  if (
    !isValidAdapterHealth(value.sourceHealth.hostApi) ||
    !isValidAdapterHealth(value.sourceHealth.cli) ||
    !isValidAdapterHealth(value.sourceHealth.gitScan)
  ) {
    return false;
  }

  if (
    !Array.isArray(value.projects) ||
    !Array.isArray(value.workspaces) ||
    !Array.isArray(value.agents) ||
    !Array.isArray(value.cursors) ||
    !Array.isArray(value.conflicts) ||
    !Array.isArray(value.gates) ||
    !Array.isArray(value.handoffs) ||
    !Array.isArray(value.activities)
  ) {
    return false;
  }

  if (!isObjectRecord(value.stats)) return false;
  const stats = value.stats;
  const numericStatKeys = [
    'totalAgents',
    'workingCount',
    'waitingCount',
    'blockedCount',
    'doneCount',
    'disconnectedCount',
    'conflictCount',
    'dirtyFileCount'
  ] as const;
  for (const key of numericStatKeys) {
    if (typeof stats[key] !== 'number' || !Number.isFinite(stats[key])) return false;
  }

  for (const ws of value.workspaces) {
    if (!isObjectRecord(ws) || typeof ws.id !== 'string' || !Array.isArray(ws.dirtyFiles)) {
      return false;
    }
  }
  for (const agent of value.agents) {
    if (
      !isObjectRecord(agent) ||
      typeof agent.id !== 'string' ||
      typeof agent.name !== 'string' ||
      typeof agent.state !== 'string'
    ) {
      return false;
    }
  }

  return true;
}
