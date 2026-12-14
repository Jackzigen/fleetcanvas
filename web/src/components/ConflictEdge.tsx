import { memo, useState } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps
} from '@xyflow/react';
import { AlertTriangle, FileWarning, GitBranch } from 'lucide-react';
import type { ConflictEdgeData } from '../layout/auto-layout';

type ConflictEdgeProps = EdgeProps<Edge<ConflictEdgeData, 'conflictArc'>>;

export const ConflictEdge = memo(function ConflictEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data
}: ConflictEdgeProps) {
  const [hovered, setHovered] = useState(false);

  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.36
  });

  const files = data?.files ?? [];
  const branches = data?.branches ?? [];
  const agentNames = data?.agentNames ?? [];
  const primaryShort = files[0]?.split('/').pop() ?? '文件冲突';
  const capsuleLabel =
    files.length > 1 ? `撞车：${files.length} 个冲突文件` : `撞车：${primaryShort}`;

  return (
    <>
      {/* Soft pulsing crimson halo */}
      <path
        d={edgePath}
        fill="none"
        stroke="#EF4444"
        strokeWidth={10}
        strokeLinecap="round"
        className="fc-conflict-glow pointer-events-none"
      />
      {/* Crisp animated dashed warning arc */}
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: '#DC2626',
          strokeWidth: 2.6,
          strokeLinecap: 'round'
        }}
        className="fc-conflict-dash"
      />

      <EdgeLabelRenderer>
        <div
          style={{
            position: 'absolute',
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            pointerEvents: 'all',
            zIndex: 60
          }}
          className="nodrag nopan"
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
        >
          <div className="relative">
            <div className="flex items-center gap-1.5 rounded-full border border-red-300 bg-red-600 px-3 py-1 text-xs font-semibold text-white shadow-[0_8px_22px_rgba(220,38,38,0.34)] transition-transform hover:scale-105">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 animate-pulse" />
              <span>{capsuleLabel}</span>
            </div>

            {hovered && (
              <div className="absolute left-1/2 top-full mt-2 w-72 -translate-x-1/2 rounded-2xl border border-red-200 bg-white/98 p-3.5 text-left shadow-[0_14px_34px_rgba(15,23,42,0.16)] backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-700">
                    <FileWarning className="h-4 w-4" />
                    跨 Worktree 文件碰撞清单
                  </span>
                  <span className="rounded-full bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-600">
                    {files.length} 个文件
                  </span>
                </div>

                <ul className="mt-2 space-y-1">
                  {files.map((f) => (
                    <li
                      key={f}
                      className="truncate rounded-lg bg-red-50/75 px-2 py-1 font-mono text-[11px] font-medium text-red-900"
                    >
                      {f}
                    </li>
                  ))}
                </ul>

                {agentNames.length > 0 && (
                  <p className="mt-2.5 text-[11px] text-slate-600">
                    涉及同事：<span className="font-semibold text-slate-800">{agentNames.join(' × ')}</span>
                  </p>
                )}

                {branches.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {branches.map((branch) => (
                      <span
                        key={branch}
                        className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-600"
                      >
                        <GitBranch className="h-2.5 w-2.5" />
                        {branch}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </EdgeLabelRenderer>
    </>
  );
});
