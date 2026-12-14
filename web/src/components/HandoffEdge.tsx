import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  type Edge,
  type EdgeProps
} from '@xyflow/react';
import { Sparkles } from 'lucide-react';
import type { HandoffEdgeData } from '../layout/auto-layout';

type HandoffEdgeProps = EdgeProps<Edge<HandoffEdgeData, 'handoffArc'>>;

export const HandoffEdge = memo(function HandoffEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data
}: HandoffEdgeProps) {
  const [edgePath, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
    curvature: 0.28
  });

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        style={{
          stroke: '#6366F1',
          strokeWidth: 2,
          strokeLinecap: 'round'
        }}
        className="fc-handoff-dash"
      />
      {data?.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'none',
              zIndex: 35
            }}
          >
            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50/95 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 shadow-xs">
              <Sparkles className="h-3 w-3" />
              {data.label}
            </span>
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});
