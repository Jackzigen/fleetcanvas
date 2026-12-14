import type { Edge, Node } from '@xyflow/react';
import type {
  CollabSnapshot,
  CursorState,
  FileConflict,
  PresenceRecord,
  ProjectGroup,
  WorkspaceNodeData
} from '../types';

export interface ProjectBannerFlowData extends Record<string, unknown> {
  project: ProjectGroup;
  workspaceCount: number;
  activeAgentCount: number;
  conflictCount: number;
}

export interface WorktreeCardFlowData extends Record<string, unknown> {
  workspace: WorkspaceNodeData;
  agents: PresenceRecord[];
  conflictFiles: string[];
  onFocusWorkspace: (workspaceId: string) => void;
}

export interface AgentCursorFlowData extends Record<string, unknown> {
  agent: PresenceRecord;
  cursor: CursorState | null;
  isColliding: boolean;
  onFocusAgent: (agent: PresenceRecord) => void;
}

export interface ConflictEdgeData extends Record<string, unknown> {
  files: string[];
  branches: string[];
  agentNames: string[];
  severity: 'warning' | 'critical';
}

export interface HandoffEdgeData extends Record<string, unknown> {
  label: string;
}

export type FleetNode =
  | Node<ProjectBannerFlowData, 'projectBanner'>
  | Node<WorktreeCardFlowData, 'worktreeCard'>
  | Node<AgentCursorFlowData, 'agentCursor'>;

export type FleetEdge = Edge<ConflictEdgeData, 'conflictArc'> | Edge<HandoffEdgeData, 'handoffArc'>;

export interface AutoLayoutResult {
  nodes: FleetNode[];
  edges: FleetEdge[];
  agentPositions: Map<string, { x: number; y: number }>;
}

const CARD_WIDTH = 360;
const CARD_BASE_HEIGHT = 178;
const FILE_ROW_HEIGHT = 34;
const COL_GAP = 140;
const ROW_GAP = 130;
const PROJECT_HEADER_HEIGHT = 56;
const PROJECT_GAP_Y = 120;

/**
 * Deterministic zero-manual-layout spatial engine:
 * Project -> Worktree Territory Cards (auto grid) -> Figma Multiplayer Agent Cursors
 * parked right onto the active file row inside their workspace, plus Conflict & Handoff edges.
 */
export function buildFleetGraph(
  snapshot: CollabSnapshot,
  callbacks: {
    onFocusWorkspace: (workspaceId: string) => void;
    onFocusAgent: (agent: PresenceRecord) => void;
  }
): AutoLayoutResult {
  const nodes: FleetNode[] = [];
  const edges: FleetEdge[] = [];
  const agentPositions = new Map<string, { x: number; y: number }>();

  const cursorByAgent = new Map<string, CursorState>();
  for (const c of snapshot.cursors) {
    cursorByAgent.set(c.agentId, c);
  }

  // Index conflicts by workspace and agent
  const conflictFilesByWorkspace = new Map<string, Set<string>>();
  const collidingAgentIds = new Set<string>();
  for (const conflict of snapshot.conflicts) {
    for (const p of conflict.participants) {
      collidingAgentIds.add(p.agentId);
      const set = conflictFilesByWorkspace.get(p.workspaceId) ?? new Set<string>();
      set.add(conflict.filePath);
      conflictFilesByWorkspace.set(p.workspaceId, set);
    }
  }

  // Group workspaces by projectId
  const workspacesByProject = new Map<string, WorkspaceNodeData[]>();
  for (const ws of snapshot.workspaces) {
    const list = workspacesByProject.get(ws.projectId) ?? [];
    list.push(ws);
    workspacesByProject.set(ws.projectId, list);
  }

  const projects: ProjectGroup[] =
    snapshot.projects.length > 0
      ? snapshot.projects
      : Array.from(workspacesByProject.keys()).map((pid) => ({
          id: pid,
          name: workspacesByProject.get(pid)?.[0]?.projectName ?? '工作空间',
          path: '',
          hostId: 'local',
          kind: 'git' as const
        }));

  // Index agents by workspaceId
  const agentsByWorkspace = new Map<string, PresenceRecord[]>();
  const unassignedAgents: PresenceRecord[] = [];
  for (const agent of snapshot.agents) {
    if (agent.workspaceId && snapshot.workspaces.some((w) => w.id === agent.workspaceId)) {
      const list = agentsByWorkspace.get(agent.workspaceId) ?? [];
      list.push(agent);
      agentsByWorkspace.set(agent.workspaceId, list);
    } else {
      unassignedAgents.push(agent);
    }
  }

  const worktreeRects = new Map<
    string,
    { x: number; y: number; width: number; height: number; workspace: WorkspaceNodeData }
  >();

  let currentY = 48;

  for (const project of projects) {
    const projectWorkspaces = workspacesByProject.get(project.id) ?? [];
    const cols = projectWorkspaces.length >= 5 ? 3 : 2;

    const projectAgentCount = projectWorkspaces.reduce(
      (sum, ws) => sum + (agentsByWorkspace.get(ws.id)?.length ?? 0),
      0
    );
    const projectConflictCount = snapshot.conflicts.filter((c) =>
      c.participants.some((p) => projectWorkspaces.some((ws) => ws.id === p.workspaceId))
    ).length;

    const gridWidth =
      Math.max(1, Math.min(cols, projectWorkspaces.length)) * CARD_WIDTH +
      Math.max(0, Math.min(cols, projectWorkspaces.length) - 1) * COL_GAP;

    nodes.push({
      id: `project:${project.id}`,
      type: 'projectBanner',
      position: { x: 48, y: currentY },
      draggable: false,
      selectable: false,
      style: { width: Math.max(gridWidth, 560) },
      data: {
        project,
        workspaceCount: projectWorkspaces.length,
        activeAgentCount: projectAgentCount,
        conflictCount: projectConflictCount
      }
    });

    const gridStartY = currentY + PROJECT_HEADER_HEIGHT + 24;
    const rowHeights: number[] = [];

    // Precompute row heights so taller file cards never overlap cards below
    projectWorkspaces.forEach((ws, index) => {
      const row = Math.floor(index / cols);
      const visibleFiles = Math.min(ws.dirtyFiles.length, 6);
      const cardHeight = CARD_BASE_HEIGHT + Math.max(1, visibleFiles) * FILE_ROW_HEIGHT;
      rowHeights[row] = Math.max(rowHeights[row] ?? CARD_BASE_HEIGHT, cardHeight);
    });

    projectWorkspaces.forEach((ws, index) => {
      const col = index % cols;
      const row = Math.floor(index / cols);
      let y = gridStartY;
      for (let r = 0; r < row; r += 1) {
        y += (rowHeights[r] ?? CARD_BASE_HEIGHT) + ROW_GAP;
      }
      const x = 48 + col * (CARD_WIDTH + COL_GAP);
      const visibleFiles = Math.min(ws.dirtyFiles.length, 6);
      const cardHeight = CARD_BASE_HEIGHT + Math.max(1, visibleFiles) * FILE_ROW_HEIGHT;

      worktreeRects.set(ws.id, { x, y, width: CARD_WIDTH, height: cardHeight, workspace: ws });

      const wsAgents = agentsByWorkspace.get(ws.id) ?? [];
      const conflictFiles = Array.from(conflictFilesByWorkspace.get(ws.id) ?? []).sort();

      nodes.push({
        id: `ws:${ws.id}`,
        type: 'worktreeCard',
        position: { x, y },
        zIndex: 1,
        data: {
          workspace: ws,
          agents: wsAgents,
          conflictFiles,
          onFocusWorkspace: callbacks.onFocusWorkspace
        }
      });

      // Position each Agent's Figma cursor neatly anchored to the exact file row inside the card
      wsAgents.forEach((agent, agentIdx) => {
        const cursor = cursorByAgent.get(agent.id) ?? null;
        const fileIdx = cursor?.filePath
          ? ws.dirtyFiles.findIndex((f) => f.filePath === cursor.filePath)
          : -1;

        const baseOffsetY =
          fileIdx >= 0
            ? 106 + Math.min(fileIdx, 5) * FILE_ROW_HEIGHT
            : 102 + agentIdx * 58;

        // Place primary agent on the right edge of its active file row; additional agents staggered cleanly
        const cursorX = x + CARD_WIDTH - 46 + (agentIdx % 2 === 1 ? -145 : 0);
        const cursorY = y + baseOffsetY + (agentIdx >= 2 ? (agentIdx - 1) * 44 : 0);

        agentPositions.set(agent.id, { x: cursorX, y: cursorY });

        nodes.push({
          id: `agent:${agent.id}`,
          type: 'agentCursor',
          position: { x: cursorX, y: cursorY },
          zIndex: 20 + agentIdx,
          data: {
            agent,
            cursor,
            isColliding: collidingAgentIds.has(agent.id),
            onFocusAgent: callbacks.onFocusAgent
          }
        });
      });
    });

    const totalRowsHeight = rowHeights.reduce((sum, h) => sum + h + ROW_GAP, 0);
    currentY = gridStartY + Math.max(totalRowsHeight, CARD_BASE_HEIGHT + ROW_GAP) + PROJECT_GAP_Y;
  }

  // Place any unassigned agents neatly in a staging row at the bottom
  unassignedAgents.forEach((agent, idx) => {
    const x = 48 + idx * 240;
    const y = currentY;
    agentPositions.set(agent.id, { x, y });
    nodes.push({
      id: `agent:${agent.id}`,
      type: 'agentCursor',
      position: { x, y },
      zIndex: 20,
      data: {
        agent,
        cursor: cursorByAgent.get(agent.id) ?? null,
        isColliding: collidingAgentIds.has(agent.id),
        onFocusAgent: callbacks.onFocusAgent
      }
    });
  });

  // Build deduplicated Conflict Red Pulse Arcs between colliding agent pairs (or worktree pairs)
  const pairMap = new Map<
    string,
    {
      sourceId: string;
      targetId: string;
      files: Set<string>;
      branches: Set<string>;
      agentNames: Set<string>;
      severity: FileConflict['severity'];
    }
  >();

  for (const conflict of snapshot.conflicts) {
    // Group participants by workspaceId, preferring an agent whose cursor directly touches the conflicting file
    const byWs = new Map<string, (typeof conflict.participants)[number]>();
    for (const p of conflict.participants) {
      const existing = byWs.get(p.workspaceId);
      if (!existing) {
        byWs.set(p.workspaceId, p);
        continue;
      }
      const existingMatchesFile = cursorByAgent.get(existing.agentId)?.filePath === conflict.filePath;
      const candidateMatchesFile = cursorByAgent.get(p.agentId)?.filePath === conflict.filePath;
      if (candidateMatchesFile && !existingMatchesFile) {
        byWs.set(p.workspaceId, p);
      }
    }
    const reps = Array.from(byWs.values());
    for (let i = 0; i < reps.length; i += 1) {
      for (let j = i + 1; j < reps.length; j += 1) {
        const a = reps[i];
        const b = reps[j];
        if (!a || !b) continue;

        const aIsWorktreeNode = a.agentId.startsWith('worktree:');
        const bIsWorktreeNode = b.agentId.startsWith('worktree:');

        const nodeA =
          !aIsWorktreeNode && agentPositions.has(a.agentId)
            ? `agent:${a.agentId}`
            : worktreeRects.has(a.workspaceId)
              ? `ws:${a.workspaceId}`
              : null;
        const nodeB =
          !bIsWorktreeNode && agentPositions.has(b.agentId)
            ? `agent:${b.agentId}`
            : worktreeRects.has(b.workspaceId)
              ? `ws:${b.workspaceId}`
              : null;
        if (!nodeA || !nodeB || nodeA === nodeB) continue;

        const [sourceId, targetId] = nodeA < nodeB ? [nodeA, nodeB] : [nodeB, nodeA];
        const pairKey = `${sourceId}<->${targetId}`;
        const entry = pairMap.get(pairKey) ?? {
          sourceId,
          targetId,
          files: new Set<string>(),
          branches: new Set<string>(),
          agentNames: new Set<string>(),
          severity: conflict.severity
        };

        entry.files.add(conflict.filePath);
        if (a.branch) entry.branches.add(a.branch);
        if (b.branch) entry.branches.add(b.branch);
        entry.agentNames.add(a.agentName);
        entry.agentNames.add(b.agentName);
        if (conflict.severity === 'critical') entry.severity = 'critical';
        pairMap.set(pairKey, entry);
      }
    }
  }

  for (const [pairKey, entry] of pairMap.entries()) {
    edges.push({
      id: `conflict:${pairKey}`,
      type: 'conflictArc',
      source: entry.sourceId,
      target: entry.targetId,
      zIndex: 40,
      data: {
        files: Array.from(entry.files).sort(),
        branches: Array.from(entry.branches),
        agentNames: Array.from(entry.agentNames),
        severity: entry.severity
      }
    });
  }

  // Build Handoff Delegation Arcs (Parent -> Subagent)
  for (const handoff of snapshot.handoffs) {
    if (!agentPositions.has(handoff.fromAgentId) || !agentPositions.has(handoff.toAgentId)) {
      continue;
    }
    edges.push({
      id: `handoff:${handoff.id}`,
      type: 'handoffArc',
      source: `agent:${handoff.fromAgentId}`,
      target: `agent:${handoff.toAgentId}`,
      zIndex: 15,
      data: {
        label: handoff.label
      }
    });
  }

  return { nodes, edges, agentPositions };
}
