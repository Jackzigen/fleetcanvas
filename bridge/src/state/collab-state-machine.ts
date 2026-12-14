import { randomUUID } from 'node:crypto';
import path from 'node:path';
import {
  deriveModulePath,
  extractFilePathFromToolInput,
  formatChineseToolAction,
  formatDefaultStateLabel,
  formatModelBadge,
  makeAvatarLabel,
  pickAgentColor,
  type ActivityEvent,
  type AdapterHealthStatus,
  type AgentState,
  type BridgeMode,
  type CollabSnapshot,
  type CollabStats,
  type CursorState,
  type DecisionGate,
  type FileConflict,
  type HandoffPulse,
  type LineDelta,
  type PresenceRecord,
  type ProjectGroup,
  type TestBadgeStatus,
  type WorkspaceNode
} from '../types.js';
import {
  detectWorktreeConflicts,
  type GitWorkspaceScanResult
} from '../adapters/git-scan.js';

export interface CollabStateMachineOptions {
  mode?: BridgeMode;
  agentTimeoutMs?: number;
  disconnectedTtlMs?: number;
  maxDisconnectedAgents?: number;
  handoffTtlMs?: number;
  maxActivities?: number;
}

export interface AgentStatusEventInput {
  id: string;
  workspaceId: string | null;
  terminalId?: string | null;
  paneKey?: string | null;
  name?: string;
  agentKind?: string;
  state: AgentState;
  stateStartedAt?: number;
  taskTitle?: string | null;
  reason?: string;
}

export interface ToolHookEventInput {
  agent: string;
  workspaceId: string | null;
  terminalId: string | null;
  tool: string;
  input?: unknown;
  output?: unknown;
  callId?: string;
  agentId?: string;
  lineDelta?: LineDelta | null;
}

export interface SubagentSpawnInput {
  id: string;
  name: string;
  parentAgentId: string;
  workspaceId: string | null;
  taskTitle?: string | null;
  filePath?: string | null;
  handoffLabel?: string;
}

export type SnapshotListener = (snapshot: CollabSnapshot) => void;

interface WorkspaceAliasEntry {
  canonicalId: string;
  authoritative: boolean;
}

function normalizePathForPrefixMatch(rawPath: string): string {
  const trimmed = rawPath.trim().replace(/\\/g, '/');
  if (!trimmed) return '';
  const normalized = path.posix.normalize(trimmed);
  if (normalized === '/') return '/';
  return normalized.replace(/\/+$/, '');
}

function extractRawFilePathFromToolInput(rawInput: unknown): string | null {
  if (!rawInput) return null;
  if (typeof rawInput === 'string') {
    const trimmed = rawInput.trim();
    if (!trimmed) return null;
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return extractRawFilePathFromToolInput(parsed);
    } catch {
      return trimmed;
    }
  }
  if (typeof rawInput === 'object') {
    const record = rawInput as Record<string, unknown>;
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
        return value.trim();
      }
    }
  }
  return null;
}

/**
 * Deterministic Collaboration State Machine managing four first-class states:
 * 1. Presence (agents & subagents lifecycle)
 * 2. Cursor (real-time file/module location & Chinese action bubble)
 * 3. Conflict (multi-worktree same-file collision detection)
 * 4. Gate (waiting/blocked approval items for "待我拍板")
 */
export class CollabStateMachine {
  private readonly mode: BridgeMode;
  private readonly bootId: string;
  private readonly agentTimeoutMs: number;
  private readonly disconnectedTtlMs: number;
  private readonly maxDisconnectedAgents: number;
  private readonly handoffTtlMs: number;
  private readonly maxActivities: number;

  private version = 1;
  private seq = 0;
  private realtimeEventSeq = 0;
  private lastUpdatedAt: number;
  private lastGitScanGeneration = 0;

  private projects = new Map<string, ProjectGroup>();
  private workspaces = new Map<string, WorkspaceNode>();
  private workspaceAliases = new Map<string, WorkspaceAliasEntry>();
  private authoritativeWorkspaceAgents = new Set<string>();
  private agents = new Map<string, PresenceRecord>();
  private cursors = new Map<string, CursorState>();
  private lastRealtimeSeqByAgent = new Map<string, number>();
  private lastStatusReceivedAtByAgent = new Map<string, number>();
  private conflicts: FileConflict[] = [];
  private gateReasons = new Map<string, string>();
  private unboundGates: DecisionGate[] = [];
  private handoffs: HandoffPulse[] = [];
  private activities: ActivityEvent[] = [];

  private sourceHealth: CollabSnapshot['sourceHealth'] = {
    hostApi: { status: 'idle', lastSuccessAt: null, lastError: null },
    cli: { status: 'idle', lastSuccessAt: null, lastError: null },
    gitScan: { status: 'idle', lastSuccessAt: null, lastError: null }
  };

  private listeners = new Set<SnapshotListener>();

  constructor(options?: CollabStateMachineOptions) {
    this.mode = options?.mode ?? 'watch';
    this.bootId = randomUUID();
    this.agentTimeoutMs = options?.agentTimeoutMs ?? 45_000;
    this.disconnectedTtlMs = options?.disconnectedTtlMs ?? 10 * 60_000;
    this.maxDisconnectedAgents = options?.maxDisconnectedAgents ?? 50;
    this.handoffTtlMs = options?.handoffTtlMs ?? 8_000;
    this.maxActivities = options?.maxActivities ?? 80;
    this.lastUpdatedAt = Date.now();
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * Monotonic counter incremented on every real-time status or tool hook event.
   * Adapters capture this before async polls and pass it back as `pollStartSeq`
   * so stale in-flight polls can never overwrite newer real-time events.
   */
  getRealtimeEventSeq(): number {
    return this.realtimeEventSeq;
  }

  /**
   * Maps a raw Orca workspace/worktree ID to its canonical `workspace.list` ID (e.g. `identity:...`).
   * Authoritative mappings (default) always supersede prior inferred or stale aliases;
   * inferred mappings never overwrite an existing valid authoritative alias.
   */
  registerWorkspaceAlias(
    rawWorkspaceId: string,
    canonicalWorkspaceId: string,
    options?: { authoritative?: boolean }
  ): void {
    const raw = rawWorkspaceId.trim();
    const canonical = canonicalWorkspaceId.trim();
    if (!raw || !canonical || raw === canonical) return;
    const authoritative = options?.authoritative ?? true;
    const existing = this.workspaceAliases.get(raw);
    if (
      !authoritative &&
      existing?.authoritative &&
      this.workspaces.has(existing.canonicalId)
    ) {
      return;
    }
    this.workspaceAliases.set(raw, { canonicalId: canonical, authoritative });
  }

  private getAuthoritativeWorkspaceAlias(rawId: string): string | null {
    const entry = this.workspaceAliases.get(rawId);
    if (entry && entry.authoritative && this.workspaces.has(entry.canonicalId)) {
      return entry.canonicalId;
    }
    return null;
  }

  private getInferredWorkspaceAlias(rawId: string): string | null {
    const entry = this.workspaceAliases.get(rawId);
    if (entry && !entry.authoritative && this.workspaces.has(entry.canonicalId)) {
      return entry.canonicalId;
    }
    return null;
  }

  resolveWorkspaceId(
    rawId: string | null | undefined,
    fallbackKnownId?: string | null
  ): string | null {
    if (rawId) {
      if (this.workspaces.has(rawId)) return rawId;
      const entry = this.workspaceAliases.get(rawId);
      if (entry && entry.authoritative && this.workspaces.has(entry.canonicalId)) {
        return entry.canonicalId;
      }
      if (fallbackKnownId && this.workspaces.has(fallbackKnownId)) {
        return fallbackKnownId;
      }
      if (entry && this.workspaces.has(entry.canonicalId)) {
        return entry.canonicalId;
      }
      return entry?.canonicalId ?? rawId;
    }
    return fallbackKnownId ?? null;
  }

  private findWorkspaceByFilePath(rawInput: unknown): WorkspaceNode | undefined {
    const rawFilePath = extractRawFilePathFromToolInput(rawInput);
    if (!rawFilePath) return undefined;
    const normalizedInput = normalizePathForPrefixMatch(rawFilePath);
    if (!normalizedInput) return undefined;

    // Longest path prefix wins so nested worktrees (e.g. /repo/.worktrees/feature)
    // always take precedence over their parent workspace (/repo).
    const sortedWorkspaces = Array.from(this.workspaces.values())
      .map((ws) => ({
        ws,
        root: normalizePathForPrefixMatch(ws.path)
      }))
      .filter((entry) => entry.root.length > 0)
      .sort((a, b) => b.root.length - a.root.length);

    for (const { ws, root } of sortedWorkspaces) {
      if (
        normalizedInput === root ||
        (root === '/' ? normalizedInput.startsWith('/') : normalizedInput.startsWith(`${root}/`))
      ) {
        return ws;
      }
    }
    return undefined;
  }

  private findExistingAgent(identity: {
    id?: string | null;
    terminalId?: string | null;
    paneKey?: string | null;
  }): PresenceRecord | undefined {
    if (identity.id) {
      const direct = this.agents.get(identity.id);
      if (direct) return direct;
    }
    if (identity.terminalId) {
      for (const a of this.agents.values()) {
        if (a.terminalId && a.terminalId === identity.terminalId) {
          return a;
        }
      }
    }
    if (identity.paneKey) {
      for (const a of this.agents.values()) {
        if (a.paneKey && a.paneKey === identity.paneKey) {
          return a;
        }
      }
    }
    return undefined;
  }

  private rekeyAgent(oldId: string, newId: string): void {
    if (oldId === newId) return;
    const oldAgent = this.agents.get(oldId);
    if (oldAgent) {
      this.agents.delete(oldId);
      this.agents.set(newId, { ...oldAgent, id: newId });
    }
    const oldCursor = this.cursors.get(oldId);
    if (oldCursor) {
      this.cursors.delete(oldId);
      if (!this.cursors.has(newId)) {
        this.cursors.set(newId, { ...oldCursor, agentId: newId });
      }
    }
    const oldGate = this.gateReasons.get(oldId);
    if (oldGate !== undefined) {
      this.gateReasons.delete(oldId);
      if (!this.gateReasons.has(newId)) {
        this.gateReasons.set(newId, oldGate);
      }
    }
    const oldSeq = this.lastRealtimeSeqByAgent.get(oldId);
    if (oldSeq !== undefined) {
      this.lastRealtimeSeqByAgent.delete(oldId);
      const prevNew = this.lastRealtimeSeqByAgent.get(newId) ?? 0;
      this.lastRealtimeSeqByAgent.set(newId, Math.max(prevNew, oldSeq));
    }
    const oldStatusAt = this.lastStatusReceivedAtByAgent.get(oldId);
    if (oldStatusAt !== undefined) {
      this.lastStatusReceivedAtByAgent.delete(oldId);
      const prevNewAt = this.lastStatusReceivedAtByAgent.get(newId) ?? 0;
      this.lastStatusReceivedAtByAgent.set(newId, Math.max(prevNewAt, oldStatusAt));
    }
    if (this.authoritativeWorkspaceAgents.has(oldId)) {
      this.authoritativeWorkspaceAgents.delete(oldId);
      this.authoritativeWorkspaceAgents.add(newId);
    }
  }

  private pruneDisconnectedAgents(now: number): boolean {
    let removed = false;
    const disconnected: PresenceRecord[] = [];

    for (const agent of this.agents.values()) {
      if (agent.state !== 'disconnected') continue;
      if (now - agent.stateStartedAt > this.disconnectedTtlMs) {
        this.agents.delete(agent.id);
        this.cursors.delete(agent.id);
        this.gateReasons.delete(agent.id);
        this.lastRealtimeSeqByAgent.delete(agent.id);
        this.lastStatusReceivedAtByAgent.delete(agent.id);
        this.authoritativeWorkspaceAgents.delete(agent.id);
        removed = true;
      } else {
        disconnected.push(agent);
      }
    }

    if (disconnected.length > this.maxDisconnectedAgents) {
      disconnected.sort((a, b) => a.stateStartedAt - b.stateStartedAt);
      const excess = disconnected.length - this.maxDisconnectedAgents;
      for (let i = 0; i < excess; i += 1) {
        const victim = disconnected[i];
        if (!victim) continue;
        this.agents.delete(victim.id);
        this.cursors.delete(victim.id);
        this.gateReasons.delete(victim.id);
        this.lastRealtimeSeqByAgent.delete(victim.id);
        this.lastStatusReceivedAtByAgent.delete(victim.id);
        this.authoritativeWorkspaceAgents.delete(victim.id);
        removed = true;
      }
    }

    return removed;
  }

  private emit(now: number): CollabSnapshot {
    this.version += 1;
    this.lastUpdatedAt = now;
    this.pruneHandoffs(now);
    const snapshot = this.getSnapshot(now);
    for (const listener of this.listeners) {
      try {
        listener(snapshot);
      } catch {
        // Isolate subscriber errors from state machine integrity
      }
    }
    return snapshot;
  }

  private pushActivity(
    kind: ActivityEvent['kind'],
    message: string,
    now: number,
    meta?: { agentId?: string; workspaceId?: string }
  ): void {
    this.seq += 1;
    this.activities.unshift({
      id: `act-${this.seq}`,
      timestamp: now,
      kind,
      agentId: meta?.agentId,
      workspaceId: meta?.workspaceId,
      message
    });
    if (this.activities.length > this.maxActivities) {
      this.activities.length = this.maxActivities;
    }
  }

  private pruneHandoffs(now: number): void {
    if (this.handoffs.length === 0) return;
    this.handoffs = this.handoffs.filter((h) => now - h.createdAt <= this.handoffTtlMs);
  }

  setAdapterHealth(
    source: keyof CollabSnapshot['sourceHealth'],
    status: AdapterHealthStatus['status'],
    now = Date.now(),
    error?: string | null
  ): void {
    const prev = this.sourceHealth[source];
    const next: AdapterHealthStatus = {
      status,
      lastSuccessAt: status === 'connected' ? now : prev.lastSuccessAt,
      lastError: status === 'connected' ? null : (error ?? prev.lastError)
    };
    const changed =
      prev.status !== next.status ||
      prev.lastError !== next.lastError ||
      (status === 'connected' && prev.lastSuccessAt === null);
    this.sourceHealth[source] = next;
    if (changed) {
      this.emit(now);
    }
  }

  /**
   * Resets all dynamic runtime state (used when restarting demo script cleanly).
   */
  reset(now = Date.now()): CollabSnapshot {
    this.projects.clear();
    this.workspaces.clear();
    this.workspaceAliases.clear();
    this.authoritativeWorkspaceAgents.clear();
    this.agents.clear();
    this.cursors.clear();
    this.lastRealtimeSeqByAgent.clear();
    this.lastStatusReceivedAtByAgent.clear();
    this.conflicts = [];
    this.gateReasons.clear();
    this.unboundGates = [];
    this.handoffs = [];
    this.activities = [];
    this.lastGitScanGeneration = 0;
    return this.emit(now);
  }

  /**
   * Ingests projects and workspaces, preserving Git scan enrichment on matching workspace IDs/paths.
   */
  ingestProjectsAndWorkspaces(
    projects: ProjectGroup[],
    workspaces: WorkspaceNode[],
    now = Date.now()
  ): CollabSnapshot {
    this.projects.clear();
    for (const p of projects) {
      this.projects.set(p.id, { ...p });
    }

    const nextWorkspaces = new Map<string, WorkspaceNode>();
    for (const ws of workspaces) {
      const prev = this.workspaces.get(ws.id);
      const samePath = prev && prev.path === ws.path;
      nextWorkspaces.set(ws.id, {
        ...ws,
        repoKey: ws.repoKey ?? (samePath ? prev.repoKey : null),
        worktreeKey: ws.worktreeKey ?? (samePath ? (prev.worktreeKey ?? null) : null),
        isGitRepo: ws.isGitRepo || (samePath ? prev.isGitRepo : false),
        dirtyFiles:
          ws.dirtyFiles.length > 0 ? ws.dirtyFiles : (samePath ? prev.dirtyFiles : []),
        modules: ws.modules.length > 0 ? ws.modules : (samePath ? prev.modules : []),
        testStatus:
          ws.testStatus !== 'unknown' ? ws.testStatus : (samePath ? prev.testStatus : 'unknown'),
        scanStale: ws.scanStale ?? (samePath ? prev.scanStale : false),
        lastScanError: ws.lastScanError ?? (samePath ? prev.lastScanError : null)
      });
    }
    this.workspaces = nextWorkspaces;

    // Clean out workspace aliases pointing to workspaces that no longer exist
    for (const [rawId, entry] of this.workspaceAliases.entries()) {
      if (!this.workspaces.has(entry.canonicalId)) {
        this.workspaceAliases.delete(rawId);
      }
    }

    this.recomputeConflicts(now);
    return this.emit(now);
  }

  /**
   * Upserts agents (e.g. from Host API or CLI poll) and keeps cursors synchronized.
   * Respects poll freshness (`pollStartedAt`) so delayed poll responses never clobber newer
   * real-time events, and preserves agents in workspaces whose individual read failed.
   */
  ingestAgents(
    incoming: PresenceRecord[],
    now = Date.now(),
    options?: {
      replaceMissing?: boolean;
      cursors?: CursorState[];
      gateNotesByAgent?: Map<string, string>;
      unboundGates?: DecisionGate[];
      preserveWorkspaceIds?: ReadonlySet<string>;
      pollStartSeq?: number;
    }
  ): CollabSnapshot {
    const incomingIds = new Set<string>();
    const pollStartSeq = options?.pollStartSeq;

    for (const rawAgent of incoming) {
      const directPrev = this.agents.get(rawAgent.id);
      if (!directPrev) {
        const matched = this.findExistingAgent({
          terminalId: rawAgent.terminalId,
          paneKey: rawAgent.paneKey
        });
        if (
          matched &&
          matched.id !== rawAgent.id &&
          !incomingIds.has(matched.id) &&
          (matched.id === rawAgent.terminalId ||
            matched.id === rawAgent.paneKey ||
            matched.workspaceId === rawAgent.workspaceId)
        ) {
          this.rekeyAgent(matched.id, rawAgent.id);
        }
      }

      const prev = this.agents.get(rawAgent.id);
      const resolvedWorkspaceId = this.resolveWorkspaceId(
        rawAgent.workspaceId,
        prev?.workspaceId ?? null
      );
      const ws = resolvedWorkspaceId ? this.workspaces.get(resolvedWorkspaceId) : undefined;
      const agent: PresenceRecord = {
        ...rawAgent,
        workspaceId: resolvedWorkspaceId,
        projectId: ws?.projectId ?? rawAgent.projectId ?? prev?.projectId ?? null,
        terminalId: rawAgent.terminalId ?? prev?.terminalId ?? null,
        paneKey: rawAgent.paneKey ?? prev?.paneKey ?? null,
        taskId: rawAgent.taskId ?? prev?.taskId ?? null
      };

      incomingIds.add(agent.id);

      // Guard against stale async poll overwriting a newer real-time status/tool event
      const agentRealtimeSeq = this.lastRealtimeSeqByAgent.get(agent.id) ?? 0;
      const isStaleComparedToRealtime =
        prev !== undefined && pollStartSeq !== undefined && agentRealtimeSeq > pollStartSeq;

      if (isStaleComparedToRealtime) {
        const preservedWorkspaceId =
          prev.workspaceId && this.workspaces.has(prev.workspaceId)
            ? prev.workspaceId
            : agent.workspaceId;
        const mergedStaleSafe: PresenceRecord = {
          ...prev,
          name: prev.name || agent.name,
          terminalId: prev.terminalId ?? agent.terminalId,
          paneKey: prev.paneKey ?? agent.paneKey,
          taskId: prev.taskId ?? agent.taskId,
          taskTitle: prev.taskTitle ?? agent.taskTitle,
          workspaceId: preservedWorkspaceId,
          projectId:
            (preservedWorkspaceId ? this.workspaces.get(preservedWorkspaceId)?.projectId : null) ??
            prev.projectId ??
            agent.projectId,
          lastSeenAt: Math.max(prev.lastSeenAt, now)
        };
        this.agents.set(agent.id, mergedStaleSafe);
        const existingCursor = this.cursors.get(agent.id);
        if (existingCursor && preservedWorkspaceId && existingCursor.workspaceId !== preservedWorkspaceId) {
          existingCursor.workspaceId = preservedWorkspaceId;
        }
        continue;
      }

      const merged: PresenceRecord = {
        ...agent,
        color: prev?.color ?? agent.color,
        stateStartedAt:
          prev && prev.state === agent.state ? prev.stateStartedAt : (agent.stateStartedAt || now),
        lastSeenAt: Math.max(prev?.lastSeenAt ?? 0, now),
        testStatus:
          agent.testStatus !== 'unknown' ? agent.testStatus : (prev?.testStatus ?? 'unknown')
      };

      this.agents.set(agent.id, merged);
      if (merged.workspaceId && this.workspaces.has(merged.workspaceId)) {
        this.authoritativeWorkspaceAgents.add(agent.id);
      }

      if (!prev) {
        this.pushActivity('agent', `${merged.name} 已上线（${merged.modelBadge}）`, now, {
          agentId: merged.id,
          workspaceId: merged.workspaceId ?? undefined
        });
      } else if (prev.state !== merged.state) {
        if (merged.state === 'waiting' || merged.state === 'blocked') {
          this.pushActivity('gate', `${merged.name} 举手等待拍板`, now, {
            agentId: merged.id,
            workspaceId: merged.workspaceId ?? undefined
          });
        } else if (merged.state === 'done') {
          this.pushActivity('agent', `${merged.name} 已完成当前任务`, now, {
            agentId: merged.id,
            workspaceId: merged.workspaceId ?? undefined
          });
        } else if (prev.state === 'disconnected' && merged.state === 'working') {
          this.pushActivity('system', `${merged.name} 已重新连线恢复工作`, now, {
            agentId: merged.id,
            workspaceId: merged.workspaceId ?? undefined
          });
        }
      }

      if (merged.state !== 'waiting' && merged.state !== 'blocked') {
        this.gateReasons.delete(merged.id);
      }

      const existingCursor = this.cursors.get(agent.id);
      if (!existingCursor) {
        this.cursors.set(agent.id, {
          agentId: agent.id,
          workspaceId: merged.workspaceId,
          modulePath: null,
          filePath: null,
          lineDelta: null,
          actionLabel: formatDefaultStateLabel(merged.state),
          toolName: null,
          updatedAt: now
        });
      } else {
        // Always keep cursor workspace aligned with authoritative agent workspace on poll merge
        existingCursor.workspaceId = merged.workspaceId;
        if (prev && prev.state !== merged.state && merged.state !== 'working') {
          existingCursor.actionLabel = formatDefaultStateLabel(merged.state);
          existingCursor.updatedAt = now;
        }
      }
    }

    if (options?.cursors) {
      for (const cursor of options.cursors) {
        const agent = this.agents.get(cursor.agentId);
        this.cursors.set(cursor.agentId, {
          ...cursor,
          workspaceId: agent?.workspaceId ?? this.resolveWorkspaceId(cursor.workspaceId)
        });
      }
    }

    if (options?.gateNotesByAgent) {
      for (const [key, note] of options.gateNotesByAgent.entries()) {
        for (const agent of this.agents.values()) {
          if (
            agent.id === key ||
            agent.terminalId === key ||
            agent.paneKey === key ||
            (agent.taskId && agent.taskId === key)
          ) {
            this.gateReasons.set(agent.id, note);
          }
        }
      }
    }

    if (options?.unboundGates !== undefined) {
      this.unboundGates = options.unboundGates.map((g) => ({ ...g }));
    }

    if (options?.replaceMissing) {
      const preserveWs = options.preserveWorkspaceIds;
      for (const [id, existing] of this.agents.entries()) {
        if (incomingIds.has(id) || existing.state === 'disconnected') continue;
        if (preserveWs && existing.workspaceId && preserveWs.has(existing.workspaceId)) {
          continue;
        }
        const agentRealtimeSeq = this.lastRealtimeSeqByAgent.get(id) ?? 0;
        if (pollStartSeq !== undefined && agentRealtimeSeq > pollStartSeq) {
          continue;
        }
        this.agents.set(id, {
          ...existing,
          state: 'disconnected',
          stateStartedAt: now
        });
        this.gateReasons.delete(id);
        const cursor = this.cursors.get(id);
        if (cursor) {
          cursor.actionLabel = formatDefaultStateLabel('disconnected');
          cursor.updatedAt = now;
        }
      }
    }

    this.pruneDisconnectedAgents(now);
    this.recomputeConflicts(now);
    return this.emit(now);
  }

  /**
   * Handles real-time `agent.status.changed` event from Host API or simulation.
   */
  applyAgentStatusChanged(event: AgentStatusEventInput, now = Date.now()): CollabSnapshot {
    const prev = this.findExistingAgent({
      id: event.id,
      terminalId: event.terminalId,
      paneKey: event.paneKey
    });
    const resolvedId = prev?.id ?? event.id;
    const prevStatusAt = this.lastStatusReceivedAtByAgent.get(resolvedId);
    if (prev && prevStatusAt !== undefined && now < prevStatusAt) {
      // Reject strictly older out-of-order status event
      return this.getSnapshot(this.lastUpdatedAt);
    }

    const kind = event.agentKind ?? prev?.agentKind ?? 'agent';
    const name = event.name ?? prev?.name ?? `${formatModelBadge(kind)} 同事`;
    const directOrAuthEventWs =
      event.workspaceId && this.workspaces.has(event.workspaceId)
        ? event.workspaceId
        : event.workspaceId
          ? this.getAuthoritativeWorkspaceAlias(event.workspaceId)
          : null;
    const workspaceId = this.resolveWorkspaceId(event.workspaceId, prev?.workspaceId ?? null);
    const ws = workspaceId ? this.workspaces.get(workspaceId) : undefined;

    if (
      event.workspaceId &&
      prev?.workspaceId &&
      this.workspaces.has(prev.workspaceId) &&
      !this.workspaces.has(event.workspaceId) &&
      !this.getAuthoritativeWorkspaceAlias(event.workspaceId)
    ) {
      this.registerWorkspaceAlias(event.workspaceId, prev.workspaceId, {
        authoritative: this.authoritativeWorkspaceAgents.has(resolvedId)
      });
    }
    if (directOrAuthEventWs) {
      this.authoritativeWorkspaceAgents.add(resolvedId);
    }

    const next: PresenceRecord = {
      id: resolvedId,
      name,
      agentKind: kind,
      modelBadge: prev?.modelBadge ?? formatModelBadge(kind),
      color: prev?.color ?? pickAgentColor(resolvedId, kind),
      avatarLabel: prev?.avatarLabel ?? makeAvatarLabel(name),
      state: event.state,
      workspaceId,
      projectId: ws?.projectId ?? prev?.projectId ?? null,
      terminalId: event.terminalId ?? prev?.terminalId ?? null,
      paneKey: event.paneKey ?? prev?.paneKey ?? null,
      parentAgentId: prev?.parentAgentId ?? null,
      taskId: prev?.taskId ?? null,
      taskTitle: event.taskTitle ?? prev?.taskTitle ?? null,
      stateStartedAt:
        prev && prev.state === event.state
          ? prev.stateStartedAt
          : (event.stateStartedAt ?? now),
      lastSeenAt: now,
      testStatus: prev?.testStatus ?? 'unknown'
    };

    this.agents.set(resolvedId, next);
    this.realtimeEventSeq += 1;
    this.lastRealtimeSeqByAgent.set(resolvedId, this.realtimeEventSeq);
    this.lastStatusReceivedAtByAgent.set(resolvedId, now);

    if (event.state === 'waiting' || event.state === 'blocked') {
      const reason =
        event.reason ?? this.gateReasons.get(resolvedId) ?? formatDefaultStateLabel(event.state);
      this.gateReasons.set(resolvedId, reason);
      if (!prev || (prev.state !== 'waiting' && prev.state !== 'blocked')) {
        this.pushActivity('gate', `${next.name}：${reason}`, now, {
          agentId: next.id,
          workspaceId: workspaceId ?? undefined
        });
      }
    } else {
      this.gateReasons.delete(resolvedId);
    }

    const prevCursor = this.cursors.get(resolvedId);
    this.cursors.set(resolvedId, {
      agentId: resolvedId,
      workspaceId,
      modulePath: prevCursor?.modulePath ?? null,
      filePath: prevCursor?.filePath ?? null,
      lineDelta: prevCursor?.lineDelta ?? null,
      actionLabel:
        event.state === 'waiting' || event.state === 'blocked'
          ? (event.reason ?? formatDefaultStateLabel(event.state))
          : prevCursor?.actionLabel && event.state === 'working'
            ? prevCursor.actionLabel
            : formatDefaultStateLabel(event.state),
      toolName: prevCursor?.toolName ?? null,
      updatedAt: now
    });

    this.recomputeConflicts(now);
    return this.emit(now);
  }

  /**
   * Handles real-time `agent.tool.before` / `agent.tool.after` hooks to glide cursors
   * smoothly onto the target file/module card with live Chinese action bubbles.
   * Preserves canonical `workspace.list` IDs even when tool hooks deliver raw worktree IDs.
   */
  applyToolHook(phase: 'before' | 'after', event: ToolHookEventInput, now = Date.now()): CollabSnapshot {
    const directEventWs =
      event.workspaceId && this.workspaces.has(event.workspaceId) ? event.workspaceId : null;
    const authAliasEventWs =
      !directEventWs && event.workspaceId
        ? this.getAuthoritativeWorkspaceAlias(event.workspaceId)
        : null;
    const authoritativeEventWs = directEventWs ?? authAliasEventWs;
    const pathMatchedWs = this.findWorkspaceByFilePath(event.input);
    const inferredAliasEventWs =
      !authoritativeEventWs && event.workspaceId
        ? this.getInferredWorkspaceAlias(event.workspaceId)
        : null;

    // Match existing agent by explicit agentId, terminalId, or (resolved workspace + agent kind)
    let matchedAgent: PresenceRecord | undefined = this.findExistingAgent({
      id: event.agentId,
      terminalId: event.terminalId
    });

    const lookupWsId = authoritativeEventWs ?? pathMatchedWs?.id ?? inferredAliasEventWs;
    if (!matchedAgent && lookupWsId) {
      for (const a of this.agents.values()) {
        if (
          a.workspaceId === lookupWsId &&
          a.agentKind.toLowerCase() === event.agent.toLowerCase() &&
          (!event.terminalId || !a.terminalId || a.terminalId === event.terminalId)
        ) {
          matchedAgent = a;
          break;
        }
      }
    }

    const matchedAgentWs =
      matchedAgent?.workspaceId && this.workspaces.has(matchedAgent.workspaceId)
        ? matchedAgent.workspaceId
        : null;
    const matchedAgentWsIsAuthoritative =
      matchedAgent !== undefined &&
      matchedAgentWs !== null &&
      this.authoritativeWorkspaceAgents.has(matchedAgent.id);

    // Determine canonical workspaceId:
    // 1. Direct canonical workspace ID or authoritative alias always wins (correcting stale aliases)
    // 2. Authoritative agent workspace (from workspace.list/agents.list/status) beats inferred aliases & corrects them
    // 3. Longest-prefix file path match beats stale inferred aliases (e.g. nested worktree under parent repo)
    // 4. Non-authoritative agent workspace or inferred alias fallback
    let workspaceId: string | null = null;
    if (authoritativeEventWs) {
      workspaceId = authoritativeEventWs;
    } else if (matchedAgentWsIsAuthoritative && matchedAgentWs) {
      if (event.workspaceId) {
        this.registerWorkspaceAlias(event.workspaceId, matchedAgentWs, { authoritative: true });
      }
      workspaceId = matchedAgentWs;
    } else if (pathMatchedWs) {
      if (event.workspaceId) {
        this.registerWorkspaceAlias(event.workspaceId, pathMatchedWs.id, { authoritative: false });
      }
      workspaceId = pathMatchedWs.id;
    } else if (matchedAgentWs) {
      if (event.workspaceId) {
        this.registerWorkspaceAlias(event.workspaceId, matchedAgentWs, { authoritative: false });
      }
      workspaceId = matchedAgentWs;
    } else {
      workspaceId = inferredAliasEventWs ?? matchedAgent?.workspaceId ?? event.workspaceId ?? null;
    }

    const agentId =
      matchedAgent?.id ??
      event.agentId ??
      event.terminalId ??
      `${workspaceId ?? 'global'}:${event.agent}`;

    if (authoritativeEventWs) {
      this.authoritativeWorkspaceAgents.add(agentId);
    }

    const ws = workspaceId ? this.workspaces.get(workspaceId) : undefined;

    if (!matchedAgent) {
      const displayName = `${formatModelBadge(event.agent)} 同事`;
      matchedAgent = {
        id: agentId,
        name: displayName,
        agentKind: event.agent,
        modelBadge: formatModelBadge(event.agent),
        color: pickAgentColor(agentId, event.agent),
        avatarLabel: makeAvatarLabel(displayName),
        state: 'working',
        workspaceId,
        projectId: ws?.projectId ?? null,
        terminalId: event.terminalId,
        paneKey: null,
        parentAgentId: null,
        taskId: null,
        taskTitle: null,
        stateStartedAt: now,
        lastSeenAt: now,
        testStatus: 'unknown'
      };
    } else {
      matchedAgent = {
        ...matchedAgent,
        state: matchedAgent.state === 'disconnected' ? 'working' : matchedAgent.state,
        workspaceId: workspaceId ?? matchedAgent.workspaceId,
        projectId: ws?.projectId ?? matchedAgent.projectId,
        terminalId: matchedAgent.terminalId ?? event.terminalId,
        lastSeenAt: now
      };
    }
    this.agents.set(agentId, matchedAgent);
    this.realtimeEventSeq += 1;
    this.lastRealtimeSeqByAgent.set(agentId, this.realtimeEventSeq);

    const extractedPath = extractFilePathFromToolInput(event.input, ws?.path);
    const prevCursor = this.cursors.get(agentId);
    const filePath = extractedPath ?? prevCursor?.filePath ?? null;
    const modulePath = deriveModulePath(filePath) ?? prevCursor?.modulePath ?? null;

    // Look up real Git line delta if available on workspace
    let lineDelta = event.lineDelta ?? null;
    if (!lineDelta && ws && filePath) {
      const dirty = ws.dirtyFiles.find((f) => f.filePath === filePath);
      if (dirty && (dirty.added > 0 || dirty.removed > 0)) {
        lineDelta = { added: dirty.added, removed: dirty.removed };
      }
    }

    const actionLabel = formatChineseToolAction(event.tool, filePath, lineDelta);

    this.cursors.set(agentId, {
      agentId,
      workspaceId: matchedAgent.workspaceId,
      modulePath,
      filePath,
      lineDelta,
      actionLabel,
      toolName: event.tool,
      updatedAt: now
    });

    if (phase === 'before' && filePath) {
      this.pushActivity('file', `${matchedAgent.name} ${actionLabel}`, now, {
        agentId,
        workspaceId: matchedAgent.workspaceId ?? undefined
      });
    }

    this.recomputeConflicts(now);
    return this.emit(now);
  }

  /**
   * Registers a subagent spawned by a parent agent and emits a live handoff pulse arc.
   */
  applySubagentSpawn(input: SubagentSpawnInput, now = Date.now()): CollabSnapshot {
    const parent = this.agents.get(input.parentAgentId);
    const workspaceId = this.resolveWorkspaceId(input.workspaceId, parent?.workspaceId ?? null);
    const ws = workspaceId ? this.workspaces.get(workspaceId) : undefined;

    const child: PresenceRecord = {
      id: input.id,
      name: input.name,
      agentKind: 'subagent',
      modelBadge: '子代理',
      color: pickAgentColor(input.id, 'subagent'),
      avatarLabel: makeAvatarLabel(input.name),
      state: 'working',
      workspaceId,
      projectId: ws?.projectId ?? parent?.projectId ?? null,
      terminalId: parent?.terminalId ?? null,
      paneKey: null,
      parentAgentId: input.parentAgentId,
      taskId: null,
      taskTitle: input.taskTitle ?? null,
      stateStartedAt: now,
      lastSeenAt: now,
      testStatus: 'unknown'
    };

    this.agents.set(child.id, child);
    this.cursors.set(child.id, {
      agentId: child.id,
      workspaceId,
      modulePath: deriveModulePath(input.filePath ?? null),
      filePath: input.filePath ?? null,
      lineDelta: null,
      actionLabel: input.taskTitle
        ? `子任务：${input.taskTitle}`
        : formatChineseToolAction('read', input.filePath ?? null),
      toolName: 'subagent',
      updatedAt: now
    });

    this.seq += 1;
    this.handoffs.push({
      id: `handoff-${this.seq}`,
      fromAgentId: input.parentAgentId,
      toAgentId: child.id,
      label: input.handoffLabel ?? '派生子代理协助',
      createdAt: now
    });

    this.pushActivity(
      'agent',
      `${parent?.name ?? input.parentAgentId} 派生了 ${child.name}（${input.handoffLabel ?? '协同处理'}）`,
      now,
      { agentId: child.id, workspaceId: workspaceId ?? undefined }
    );

    this.recomputeConflicts(now);
    return this.emit(now);
  }

  /**
   * Applies Tier 1C Git scan results and recomputes cross-worktree file collisions.
   * - Rejects out-of-order scan generations and deleted/re-pathed workspaces.
   * - On `error` outcomes, preserves previous dirtyFiles & conflicts and marks workspace stale + health degraded.
   */
  applyGitScan(
    results: GitWorkspaceScanResult[],
    now = Date.now(),
    options?: { scanGeneration?: number }
  ): CollabSnapshot {
    if (
      options?.scanGeneration !== undefined &&
      options.scanGeneration < this.lastGitScanGeneration
    ) {
      return this.getSnapshot(this.lastUpdatedAt);
    }
    if (options?.scanGeneration !== undefined) {
      this.lastGitScanGeneration = options.scanGeneration;
    }

    const previousConflictIds = new Set(this.conflicts.map((c) => c.id));
    let hadScanError = false;
    let lastErrorMessage: string | null = null;

    for (const scan of results) {
      const ws = this.workspaces.get(scan.workspaceId);
      if (!ws) continue;
      // Guard against workspace path changing while async Git scan was in flight
      if (ws.path && scan.workspacePath && ws.path !== scan.workspacePath) {
        continue;
      }

      const outcome =
        scan.status ?? (scan.error ? 'error' : scan.isGitRepo ? 'ok' : 'not-git');

      if (outcome === 'error') {
        hadScanError = true;
        lastErrorMessage = scan.error ?? 'Git 工作树扫描失败';
        ws.scanStale = true;
        ws.lastScanError = lastErrorMessage;
        // Preserve previous dirtyFiles, modules, repoKey, worktreeKey, and conflicts!
        continue;
      }

      if (outcome === 'not-git') {
        ws.isGitRepo = false;
        ws.repoKey = null;
        ws.worktreeKey = null;
        ws.dirtyFiles = [];
        ws.modules = [];
        ws.scanStale = false;
        ws.lastScanError = null;
        continue;
      }

      ws.isGitRepo = true;
      ws.repoKey = scan.repoKey;
      ws.worktreeKey = scan.worktreeKey ?? ws.worktreeKey ?? ws.path;
      ws.branch = scan.branch ?? ws.branch;
      ws.dirtyFiles = scan.dirtyFiles;
      ws.modules = scan.modules;
      ws.scanStale = false;
      ws.lastScanError = null;
      if (scan.dirtyFiles.length > 0) {
        ws.lastActivityAt = now;
      }

      // Refresh cursor lineDelta when agent cursor points at a dirty file in this workspace
      for (const cursor of this.cursors.values()) {
        if (cursor.workspaceId === ws.id && cursor.filePath) {
          const match = scan.dirtyFiles.find((f) => f.filePath === cursor.filePath);
          if (match && (match.added > 0 || match.removed > 0)) {
            cursor.lineDelta = { added: match.added, removed: match.removed };
            if (cursor.toolName) {
              cursor.actionLabel = formatChineseToolAction(
                cursor.toolName,
                cursor.filePath,
                cursor.lineDelta
              );
            }
          }
        }
      }
    }

    this.recomputeConflicts(now);

    for (const conflict of this.conflicts) {
      if (!previousConflictIds.has(conflict.id)) {
        const names = Array.from(new Set(conflict.participants.map((p) => p.agentName))).join(' 与 ');
        this.pushActivity(
          'conflict',
          `文件撞车告警：${names} 同时修改了 ${conflict.filePath}`,
          now
        );
      }
    }

    if (hadScanError) {
      this.sourceHealth.gitScan = {
        status: 'degraded',
        lastSuccessAt: this.sourceHealth.gitScan.lastSuccessAt,
        lastError: lastErrorMessage
      };
    } else {
      this.sourceHealth.gitScan = {
        status: 'connected',
        lastSuccessAt: now,
        lastError: null
      };
    }

    return this.emit(now);
  }

  /**
   * Updates test badge status (reserved for redgreen / agy-guard integration & demo).
   */
  setWorkspaceTestStatus(
    workspaceId: string,
    status: TestBadgeStatus,
    now = Date.now(),
    agentId?: string
  ): CollabSnapshot {
    const ws = this.workspaces.get(workspaceId);
    if (ws) {
      ws.testStatus = status;
    }
    if (agentId) {
      const agent = this.agents.get(agentId);
      if (agent) {
        agent.testStatus = status;
      }
    }
    if (status === 'passed' && ws) {
      this.pushActivity('test', `${ws.branch ?? ws.name} 单元测试全绿通过`, now, {
        workspaceId,
        agentId
      });
    } else if (status === 'failed' && ws) {
      this.pushActivity('test', `${ws.branch ?? ws.name} 单元测试未通过，请检查`, now, {
        workspaceId,
        agentId
      });
    }
    return this.emit(now);
  }

  /**
   * Resolves a waiting/blocked approval gate for an agent (returns it to working or done).
   * Strictly guards transition so only `waiting` / `blocked` agents transition; repeated calls are idempotent.
   */
  resolveGate(
    agentId: string,
    nextState: 'working' | 'done' = 'working',
    now = Date.now(),
    resolutionLabel?: string
  ): CollabSnapshot {
    const agent = this.agents.get(agentId);
    if (!agent || (agent.state !== 'waiting' && agent.state !== 'blocked')) {
      return this.getSnapshot(this.lastUpdatedAt);
    }

    agent.state = nextState;
    agent.stateStartedAt = now;
    agent.lastSeenAt = now;
    this.gateReasons.delete(agentId);

    const cursor = this.cursors.get(agentId);
    if (cursor) {
      cursor.actionLabel =
        resolutionLabel ?? (nextState === 'done' ? '审批已通过，任务完成' : '审批已放行，继续执行中');
      cursor.updatedAt = now;
    }

    this.pushActivity('gate', `${agent.name} 审批已放行`, now, {
      agentId,
      workspaceId: agent.workspaceId ?? undefined
    });

    return this.emit(now);
  }

  /**
   * Transitions agents whose heartbeat exceeded `agentTimeoutMs` to `disconnected`,
   * and evicts expired or excess disconnected agents so long-running memory stays strictly bounded.
   */
  sweepTimeouts(now = Date.now()): CollabSnapshot {
    let changed = false;

    for (const agent of this.agents.values()) {
      if (agent.state === 'disconnected' || agent.state === 'done') continue;
      if (now - agent.lastSeenAt > this.agentTimeoutMs) {
        agent.state = 'disconnected';
        agent.stateStartedAt = now;
        this.gateReasons.delete(agent.id);
        const cursor = this.cursors.get(agent.id);
        if (cursor) {
          cursor.actionLabel = formatDefaultStateLabel('disconnected');
          cursor.updatedAt = now;
        }
        this.pushActivity('system', `${agent.name} 心跳超时，已标记断连`, now, {
          agentId: agent.id,
          workspaceId: agent.workspaceId ?? undefined
        });
        changed = true;
      }
    }

    if (this.pruneDisconnectedAgents(now)) {
      changed = true;
    }

    const beforeHandoffs = this.handoffs.length;
    this.pruneHandoffs(now);
    if (this.handoffs.length !== beforeHandoffs) {
      changed = true;
    }

    if (changed) {
      this.recomputeConflicts(now);
      return this.emit(now);
    }
    return this.getSnapshot(now);
  }

  /**
   * Marks all live agents disconnected when Orca host restarts or becomes unreachable,
   * so recovery via next `ingestAgents` cleanly restores state without duplicate ghosts.
   */
  handleHostDisconnected(reason: string, now = Date.now()): CollabSnapshot {
    let changed = false;
    for (const agent of this.agents.values()) {
      if (agent.state !== 'disconnected') {
        agent.state = 'disconnected';
        agent.stateStartedAt = now;
        this.gateReasons.delete(agent.id);
        changed = true;
      }
    }
    this.unboundGates = [];
    this.sourceHealth.cli = {
      status: 'unavailable',
      lastSuccessAt: this.sourceHealth.cli.lastSuccessAt,
      lastError: reason
    };
    if (changed) {
      this.pushActivity('system', `与 Orca 断开连接：${reason}`, now);
    }
    this.recomputeConflicts(now);
    return this.emit(now);
  }

  handleHostRecovered(now = Date.now()): CollabSnapshot {
    this.sourceHealth.cli = {
      status: 'connected',
      lastSuccessAt: now,
      lastError: null
    };
    this.pushActivity('system', 'Orca 重启恢复完成，已重新同步协作状态', now);
    return this.emit(now);
  }

  private recomputeConflicts(now: number): void {
    this.conflicts = detectWorktreeConflicts(
      Array.from(this.workspaces.values()),
      Array.from(this.agents.values()),
      this.conflicts,
      now,
      Array.from(this.cursors.values())
    );
  }

  private buildGates(): DecisionGate[] {
    const gates: DecisionGate[] = [];
    for (const agent of this.agents.values()) {
      if (agent.state !== 'waiting' && agent.state !== 'blocked') continue;
      const ws = agent.workspaceId ? this.workspaces.get(agent.workspaceId) : undefined;
      gates.push({
        id: `gate:${agent.id}`,
        agentId: agent.id,
        agentName: agent.name,
        agentColor: agent.color,
        modelBadge: agent.modelBadge,
        workspaceId: agent.workspaceId,
        workspaceName: ws?.name ?? '未绑定工作区',
        branch: ws?.branch ?? null,
        terminalId: agent.terminalId,
        state: agent.state,
        reason: this.gateReasons.get(agent.id) ?? formatDefaultStateLabel(agent.state),
        waitingSince: agent.stateStartedAt,
        actionHint: agent.terminalId ? '点击跳回 Orca 终端拍板' : '点击定位到协作卡片'
      });
    }
    for (const unbound of this.unboundGates) {
      gates.push({ ...unbound });
    }
    return gates.sort((a, b) => a.waitingSince - b.waitingSince);
  }

  private computeStats(): CollabStats {
    let workingCount = 0;
    let waitingCount = 0;
    let blockedCount = 0;
    let doneCount = 0;
    let disconnectedCount = 0;

    for (const a of this.agents.values()) {
      switch (a.state) {
        case 'working':
          workingCount += 1;
          break;
        case 'waiting':
          waitingCount += 1;
          break;
        case 'blocked':
          blockedCount += 1;
          break;
        case 'done':
          doneCount += 1;
          break;
        case 'disconnected':
          disconnectedCount += 1;
          break;
      }
    }

    const dirtyFileSet = new Set<string>();
    for (const ws of this.workspaces.values()) {
      for (const f of ws.dirtyFiles) {
        dirtyFileSet.add(`${ws.id}:${f.filePath}`);
      }
    }

    return {
      totalAgents: this.agents.size,
      workingCount,
      waitingCount,
      blockedCount,
      doneCount,
      disconnectedCount,
      conflictCount: this.conflicts.length,
      dirtyFileCount: dirtyFileSet.size
    };
  }

  getWorkspacesForScan(): Array<{ id: string; path: string; hostId: string | null }> {
    return Array.from(this.workspaces.values()).map((w) => ({
      id: w.id,
      path: w.path,
      hostId: w.hostId
    }));
  }

  getSnapshot(now = this.lastUpdatedAt): CollabSnapshot {
    this.pruneHandoffs(now);
    return {
      version: this.version,
      bootId: this.bootId,
      timestamp: now,
      mode: this.mode,
      sourceHealth: {
        hostApi: { ...this.sourceHealth.hostApi },
        cli: { ...this.sourceHealth.cli },
        gitScan: { ...this.sourceHealth.gitScan }
      },
      projects: Array.from(this.projects.values()).map((p) => ({ ...p })),
      workspaces: Array.from(this.workspaces.values()).map((w) => ({
        ...w,
        dirtyFiles: w.dirtyFiles.map((f) => ({ ...f })),
        modules: [...w.modules]
      })),
      agents: Array.from(this.agents.values()).map((a) => ({ ...a })),
      cursors: Array.from(this.cursors.values()).map((c) => ({
        ...c,
        lineDelta: c.lineDelta ? { ...c.lineDelta } : null
      })),
      conflicts: this.conflicts.map((c) => ({
        ...c,
        participants: c.participants.map((p) => ({ ...p }))
      })),
      gates: this.buildGates(),
      handoffs: this.handoffs.map((h) => ({ ...h })),
      activities: this.activities.map((a) => ({ ...a })),
      stats: this.computeStats()
    };
  }
}
