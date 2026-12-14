export type AgentState = 'working' | 'blocked' | 'waiting' | 'done' | 'disconnected';
export type TestBadgeStatus = 'unknown' | 'running' | 'passed' | 'failed';
export type BridgeMode = 'demo' | 'watch' | 'plugin';

export interface LineDelta {
  added: number;
  removed: number;
}

export interface GitFileChange {
  filePath: string;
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
  isGitRepo: boolean;
  dirtyFiles: GitFileChange[];
  modules: string[];
  testStatus: TestBadgeStatus;
  lastActivityAt: number | null;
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
