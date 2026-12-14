import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type EdgeTypes,
  type NodeTypes
} from '@xyflow/react';
import { useFleetStream } from '../hooks/useFleetStream';
import { buildFleetGraph } from '../layout/auto-layout';
import type { CollabSnapshot, DecisionGate, PresenceRecord } from '../types';
import { ActivityDrawer } from './ActivityDrawer';
import { AgentCursorNode } from './AgentCursorNode';
import { ConflictEdge } from './ConflictEdge';
import { GateIsland } from './GateIsland';
import { HandoffEdge } from './HandoffEdge';
import { ProjectBannerNode } from './ProjectBannerNode';
import { TopToolbar } from './TopToolbar';
import { WorktreeNode } from './WorktreeNode';

const nodeTypes: NodeTypes = {
  projectBanner: ProjectBannerNode,
  worktreeCard: WorktreeNode,
  agentCursor: AgentCursorNode
};

const edgeTypes: EdgeTypes = {
  conflictArc: ConflictEdge,
  handoffArc: HandoffEdge
};

export interface FleetCanvasViewProps {
  snapshot: CollabSnapshot;
  connection: ReturnType<typeof useFleetStream>['connection'];
  demoPaused: boolean;
  demoAgentCount: 5 | 10;
  onToggleDemoPause: () => void;
  onRestartDemo: () => void;
  onSetDemoAgentCount: (count: 5 | 10) => void;
  onApproveDemoGate: (agentId: string) => void;
  onSwitchToLocalDemo: () => void;
  onFocusTarget: (
    workspaceId: string | null,
    terminalId: string | null
  ) => Promise<{ focused: boolean; via: string; reason?: string }>;
}

function FleetCanvasInner({
  snapshot,
  connection,
  demoPaused,
  demoAgentCount,
  onToggleDemoPause,
  onRestartDemo,
  onSetDemoAgentCount,
  onApproveDemoGate,
  onSwitchToLocalDemo,
  onFocusTarget
}: FleetCanvasViewProps) {
  const { fitView, setCenter } = useReactFlow();
  const [toast, setToast] = useState<string | null>(null);
  const [clockNow, setClockNow] = useState<number>(() => Date.now());
  const hasAutoFittedRef = useRef(false);

  // Tick 1s clock purely for "已等 X 秒" timer inside GateIsland
  useEffect(() => {
    const id = window.setInterval(() => setClockNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  const handleFocusWorkspace = useCallback(
    (workspaceId: string) => {
      void onFocusTarget(workspaceId, null).then((res) => {
        if (res.focused) {
          showToast(`已切换至工作区（${res.via}）`);
        }
      });
    },
    [onFocusTarget, showToast]
  );

  const handleFocusAgent = useCallback(
    (agent: PresenceRecord) => {
      void onFocusTarget(agent.workspaceId, agent.terminalId).then((res) => {
        if (res.focused) {
          showToast(`已聚焦 ${agent.name} 的终端`);
        } else if (res.reason) {
          showToast(`${agent.name}：${res.reason}`);
        }
      });
    },
    [onFocusTarget, showToast]
  );

  const graph = useMemo(
    () =>
      buildFleetGraph(snapshot, {
        onFocusWorkspace: handleFocusWorkspace,
        onFocusAgent: handleFocusAgent
      }),
    [snapshot, handleFocusWorkspace, handleFocusAgent]
  );

  // Auto-fit once when initial nodes arrive
  useEffect(() => {
    if (!hasAutoFittedRef.current && graph.nodes.length > 0) {
      hasAutoFittedRef.current = true;
      window.requestAnimationFrame(() => {
        void fitView({ padding: 0.16, duration: 420 });
      });
    }
  }, [graph.nodes.length, fitView]);

  const handleFitView = useCallback(() => {
    void fitView({ padding: 0.16, duration: 420 });
  }, [fitView]);

  const handleLocateAgent = useCallback(
    (agentId: string) => {
      const pos = graph.agentPositions.get(agentId);
      if (!pos) return;
      void setCenter(pos.x + 80, pos.y + 40, { zoom: 1.08, duration: 480 });
    },
    [graph.agentPositions, setCenter]
  );

  const handleJumpGate = useCallback(
    (gate: DecisionGate) => {
      handleLocateAgent(gate.agentId);
      void onFocusTarget(gate.workspaceId, gate.terminalId).then((res) => {
        if (res.focused) {
          showToast(`已跳回 ${gate.agentName} 所在终端`);
        } else if (res.reason) {
          showToast(res.reason);
        }
      });
    },
    [handleLocateAgent, onFocusTarget, showToast]
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#F6F8FB]">
      <ReactFlow
        nodes={graph.nodes}
        edges={graph.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.35}
        maxZoom={1.75}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={22}
          size={1.4}
          color="#D5DCE6"
        />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-right"
          pannable
          zoomable
          nodeColor={(node) => {
            if (node.type === 'agentCursor') {
              const agent = (node.data as { agent?: PresenceRecord })?.agent;
              return agent?.color ?? '#2563EB';
            }
            if (node.type === 'worktreeCard') return '#CBD5E1';
            return '#94A3B8';
          }}
          maskColor="rgba(241, 245, 249, 0.72)"
        />
      </ReactFlow>

      {/* Top-Left Floating Figma Toolbar */}
      <div className="pointer-events-none fixed left-4 top-4 z-30 max-w-[calc(100vw-370px)]">
        <TopToolbar
          snapshot={snapshot}
          connection={connection}
          demoPaused={demoPaused}
          demoAgentCount={demoAgentCount}
          onToggleDemoPause={onToggleDemoPause}
          onRestartDemo={onRestartDemo}
          onSetDemoAgentCount={onSetDemoAgentCount}
          onFitView={handleFitView}
          onSwitchToLocalDemo={onSwitchToLocalDemo}
        />
      </div>

      {/* Top-Right Floating "待我拍板" Island */}
      <div className="pointer-events-auto fixed right-4 top-4 z-30">
        <GateIsland
          gates={snapshot.gates}
          mode={snapshot.mode}
          now={clockNow}
          onLocateAgent={handleLocateAgent}
          onJumpToTerminal={handleJumpGate}
          onApproveDemoGate={onApproveDemoGate}
        />
      </div>

      {/* Bottom-Left Collapsible Team Activity Feed (shifted right of ReactFlow Controls) */}
      <div className="pointer-events-none fixed bottom-4 left-16 z-30 hidden sm:block">
        <ActivityDrawer activities={snapshot.activities} />
      </div>

      {/* Empty Workspace Hint when connected to real Orca with 0 workspaces */}
      {snapshot.workspaces.length === 0 && snapshot.agents.length === 0 && (
        <div className="pointer-events-auto fixed inset-0 z-20 flex items-center justify-center">
          <div className="max-w-md rounded-3xl border border-slate-200 bg-white/96 p-7 text-center shadow-[0_20px_50px_rgba(15,23,42,0.1)] backdrop-blur-md">
            <h2 className="text-base font-bold text-slate-900">等待 Orca 活跃工作区上线</h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              当前尚未检测到正在运行的 Orca Worktree 或 Agent。你可以先启动 Orca 里的 AI 同事，或一键切到内置 30 秒演示剧本体验多人光标与文件碰撞告警。
            </p>
            <button
              type="button"
              onClick={onSwitchToLocalDemo}
              className="mt-4 rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-500"
            >
              立即预览 30 秒多人协作演示
            </button>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Center Action Feedback Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-slate-900/92 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md">
          {toast}
        </div>
      )}
    </div>
  );
}

export function FleetCanvasView(props: FleetCanvasViewProps) {
  return (
    <ReactFlowProvider>
      <FleetCanvasInner {...props} />
    </ReactFlowProvider>
  );
}

export function FleetCanvasBoard() {
  const stream = useFleetStream();
  return (
    <FleetCanvasView
      snapshot={stream.snapshot}
      connection={stream.connection}
      demoPaused={stream.demoPaused}
      demoAgentCount={stream.demoAgentCount}
      onToggleDemoPause={stream.toggleDemoPause}
      onRestartDemo={stream.restartDemo}
      onSetDemoAgentCount={stream.setDemoAgentCount}
      onApproveDemoGate={stream.approveDemoGate}
      onSwitchToLocalDemo={stream.switchToLocalDemo}
      onFocusTarget={stream.focusTarget}
    />
  );
}
