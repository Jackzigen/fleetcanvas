import {
  AlertTriangle,
  FileCode2,
  Hand,
  Layers,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Users
} from 'lucide-react';
import type { ConnectionKind } from '../hooks/useFleetStream';
import type { CollabSnapshot } from '../types';

interface TopToolbarProps {
  snapshot: CollabSnapshot;
  connection: ConnectionKind;
  demoPaused: boolean;
  demoAgentCount: 5 | 10;
  onToggleDemoPause: () => void;
  onRestartDemo: () => void;
  onSetDemoAgentCount: (count: 5 | 10) => void;
  onFitView: () => void;
  onSwitchToLocalDemo: () => void;
}

function connectionBadge(
  connection: ConnectionKind,
  snapshot: CollabSnapshot
): {
  dot: string;
  label: string;
} {
  if (connection === 'local-demo') {
    return { dot: 'bg-indigo-500', label: '内置 30 秒离线演示' };
  }
  if (connection === 'reconnecting') {
    return { dot: 'bg-amber-400 animate-pulse', label: '正在重连本地桥接...' };
  }

  const transport = connection === 'ws' ? 'WS' : 'SSE';
  if (snapshot.mode === 'demo') {
    return { dot: 'bg-emerald-500', label: `Bridge 演示流 (${transport})` };
  }

  const primary =
    snapshot.mode === 'plugin' ? snapshot.sourceHealth.hostApi : snapshot.sourceHealth.cli;
  const gitScan = snapshot.sourceHealth.gitScan;

  if (primary.status === 'unavailable') {
    return { dot: 'bg-amber-500', label: `桥接已连 · Orca 未就绪 (${transport})` };
  }
  if (primary.status === 'degraded' || gitScan.status === 'degraded') {
    return { dot: 'bg-amber-500', label: `桥接已连 · 数据降级 (${transport})` };
  }
  if (primary.status === 'idle') {
    return { dot: 'bg-sky-500', label: `桥接已连 · 等待 Orca (${transport})` };
  }
  return { dot: 'bg-emerald-500', label: `实时联动 Orca (${transport})` };
}

export function TopToolbar({
  snapshot,
  connection,
  demoPaused,
  demoAgentCount,
  onToggleDemoPause,
  onRestartDemo,
  onSetDemoAgentCount,
  onFitView,
  onSwitchToLocalDemo
}: TopToolbarProps) {
  const conn = connectionBadge(connection, snapshot);
  const gateTotal = snapshot.gates.length;

  return (
    <header className="pointer-events-auto flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-200/90 bg-white/94 px-3.5 py-2 shadow-[0_10px_30px_rgba(15,23,42,0.08)] backdrop-blur-md">
      {/* Brand Mark */}
      <div className="flex items-center gap-2 pr-1">
        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
          <Layers className="h-4.5 w-4.5" />
        </div>
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold tracking-tight text-slate-900">FleetCanvas</span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-medium text-slate-600">
              <span className={`h-1.5 w-1.5 rounded-full ${conn.dot}`} />
              {conn.label}
            </span>
          </div>
          <p className="text-[10.5px] text-slate-400">Orca 多人实时协作画布</p>
        </div>
      </div>

      <div className="hidden h-6 w-px bg-slate-200 sm:block" />

      {/* Live KPI Pills */}
      <div className="flex items-center gap-1.5 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-50/90 px-2.5 py-1 font-semibold text-blue-700">
          <Users className="h-3.5 w-3.5" />
          在线 {snapshot.stats.totalAgents}
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
          <FileCode2 className="h-3.5 w-3.5 text-slate-500" />
          修改文件 {snapshot.stats.dirtyFileCount}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-semibold ${
            snapshot.stats.conflictCount > 0
              ? 'bg-red-50 text-red-600 ring-1 ring-red-200'
              : 'bg-slate-100 text-slate-500'
          }`}
        >
          <AlertTriangle
            className={`h-3.5 w-3.5 ${snapshot.stats.conflictCount > 0 ? 'animate-pulse' : ''}`}
          />
          碰撞 {snapshot.stats.conflictCount}
        </span>
        {gateTotal > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 ring-1 ring-amber-200">
            <Hand className="h-3.5 w-3.5" />
            待拍板 {gateTotal}
          </span>
        )}
      </div>

      <div className="hidden h-6 w-px bg-slate-200 md:block" />

      {/* Controls */}
      <div className="flex items-center gap-1.5">
        {snapshot.mode === 'demo' && (
          <>
            <button
              type="button"
              onClick={onToggleDemoPause}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {demoPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {demoPaused ? '继续' : '暂停'}
            </button>
            <button
              type="button"
              onClick={onRestartDemo}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              title="重播 30 秒协作剧本"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              重播
            </button>
            <button
              type="button"
              onClick={() => onSetDemoAgentCount(demoAgentCount === 5 ? 10 : 5)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
              title="切换 5 位 / 10 位并发 AI 同事场景"
            >
              {demoAgentCount === 5 ? '切到 10 同事压测' : '切回 5 同事演示'}
            </button>
          </>
        )}

        {connection === 'reconnecting' && (
          <button
            type="button"
            onClick={onSwitchToLocalDemo}
            className="rounded-xl bg-indigo-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-indigo-500"
          >
            切到离线演示
          </button>
        )}

        <button
          type="button"
          onClick={onFitView}
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
          title="自动缩放适配全画布"
        >
          <Maximize2 className="h-3.5 w-3.5" />
          全景
        </button>
      </div>
    </header>
  );
}
