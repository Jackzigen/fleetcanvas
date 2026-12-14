import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FleetCanvasView } from '../src/components/FleetCanvasBoard';
import { buildLocalDemoSnapshot } from '../src/demo/local-demo';
import { buildFleetGraph } from '../src/layout/auto-layout';

describe('FleetCanvas Web — 自动布局与 Figma 画布组件冒烟测试', () => {
  it('自动布局为 5 Agent 碰撞+审批阶段生成无重叠工作区卡片、冲突红弧线与子代理交接弧线', () => {
    const snap = buildLocalDemoSnapshot({
      elapsedSec: 12,
      durationSec: 30,
      paused: false,
      agentCount: 5,
      approvedIds: new Set()
    });

    const graph = buildFleetGraph(snap, {
      onFocusWorkspace: () => {},
      onFocusAgent: () => {}
    });

    const worktreeNodes = graph.nodes.filter((n) => n.type === 'worktreeCard');
    const agentNodes = graph.nodes.filter((n) => n.type === 'agentCursor');
    const conflictEdges = graph.edges.filter((e) => e.type === 'conflictArc');
    const handoffEdges = graph.edges.filter((e) => e.type === 'handoffArc');

    expect(worktreeNodes).toHaveLength(4);
    expect(agentNodes).toHaveLength(5);
    expect(conflictEdges).toHaveLength(1);
    expect(conflictEdges[0]?.data?.files).toEqual(['src/auth/middleware.ts']);
    expect(handoffEdges).toHaveLength(1);

    // Ensure no two worktree cards share the exact same top-left position
    const coords = new Set(worktreeNodes.map((n) => `${n.position.x},${n.position.y}`));
    expect(coords.size).toBe(worktreeNodes.length);
  });

  it('10 Agent 压测场景自动切为 3 列网格并生成 3 条冲突告警弧线', () => {
    const snap = buildLocalDemoSnapshot({
      elapsedSec: 12,
      durationSec: 30,
      paused: false,
      agentCount: 10,
      approvedIds: new Set()
    });

    const graph = buildFleetGraph(snap, {
      onFocusWorkspace: () => {},
      onFocusAgent: () => {}
    });

    const worktreeNodes = graph.nodes.filter((n) => n.type === 'worktreeCard');
    const agentNodes = graph.nodes.filter((n) => n.type === 'agentCursor');
    const conflictEdges = graph.edges.filter((e) => e.type === 'conflictArc');

    expect(worktreeNodes).toHaveLength(6);
    expect(agentNodes).toHaveLength(10);
    expect(conflictEdges.length).toBeGreaterThanOrEqual(3);
  });

  it('渲染中文界面、KPI 状态栏、待我拍板浮岛，并响应放行与跳回终端点击', async () => {
    const onApprove = vi.fn();
    const onFocusTarget = vi.fn(async () => ({ focused: true, via: 'terminal.focus' }));
    const snap = buildLocalDemoSnapshot({
      elapsedSec: 12,
      durationSec: 30,
      paused: false,
      agentCount: 5,
      approvedIds: new Set()
    });

    render(
      <FleetCanvasView
        snapshot={snap}
        connection="ws"
        demoPaused={false}
        demoAgentCount={5}
        onToggleDemoPause={() => {}}
        onRestartDemo={() => {}}
        onSetDemoAgentCount={() => {}}
        onApproveDemoGate={onApprove}
        onSwitchToLocalDemo={() => {}}
        onFocusTarget={onFocusTarget}
      />
    );

    expect(screen.getByText('FleetCanvas')).toBeInTheDocument();
    expect(screen.getByText('Orca 多人实时协作画布')).toBeInTheDocument();
    expect(screen.getByTestId('gate-island')).toBeInTheDocument();
    expect(screen.getByText('待我拍板')).toBeInTheDocument();
    expect(screen.getByText('在线 5')).toBeInTheDocument();
    expect(screen.getByText('碰撞 1')).toBeInTheDocument();

    // Click demo approve button on first gate item
    const approveButtons = screen.getAllByRole('button', { name: '放行' });
    expect(approveButtons.length).toBeGreaterThanOrEqual(1);
    fireEvent.click(approveButtons[0]!);
    expect(onApprove).toHaveBeenCalledTimes(1);

    // Click jump back to terminal button
    const jumpButtons = screen.getAllByRole('button', { name: '跳回终端' });
    fireEvent.click(jumpButtons[0]!);
    await waitFor(() => {
      expect(onFocusTarget).toHaveBeenCalledTimes(1);
    });
  });

  it('测试全绿且无审批阻塞时，右上角显示「全部顺畅」状态', () => {
    const snap = buildLocalDemoSnapshot({
      elapsedSec: 26,
      durationSec: 30,
      paused: false,
      agentCount: 5,
      approvedIds: new Set()
    });

    render(
      <FleetCanvasView
        snapshot={snap}
        connection="local-demo"
        demoPaused={false}
        demoAgentCount={5}
        onToggleDemoPause={() => {}}
        onRestartDemo={() => {}}
        onSetDemoAgentCount={() => {}}
        onApproveDemoGate={() => {}}
        onSwitchToLocalDemo={() => {}}
        onFocusTarget={async () => ({ focused: true, via: 'local-demo' })}
      />
    );

    expect(screen.getByTestId('gate-island-clear')).toBeInTheDocument();
    expect(screen.getByText('全部顺畅 · 暂无待我拍板')).toBeInTheDocument();
    expect(screen.getByText('碰撞 0')).toBeInTheDocument();
  });
});
