import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import { motion } from 'framer-motion';
import { Check, Hand, OctagonAlert, WifiOff } from 'lucide-react';
import type { AgentCursorFlowData } from '../layout/auto-layout';
import type { AgentState } from '../types';

type AgentCursorProps = NodeProps<Node<AgentCursorFlowData, 'agentCursor'>>;

function statusVisual(state: AgentState): {
  ringClass: string;
  dotColor: string;
  label: string;
} {
  switch (state) {
    case 'working':
      return { ringClass: 'fc-halo-working ring-emerald-400', dotColor: '#10B981', label: '开发中' };
    case 'waiting':
      return { ringClass: 'fc-halo-waiting ring-amber-400', dotColor: '#F59E0B', label: '举手等待' };
    case 'blocked':
      return { ringClass: 'fc-halo-blocked ring-red-500', dotColor: '#EF4444', label: '卡审批' };
    case 'done':
      return { ringClass: 'ring-slate-300', dotColor: '#64748B', label: '已完成' };
    case 'disconnected':
      return { ringClass: 'ring-slate-300 opacity-65', dotColor: '#94A3B8', label: '已断连' };
  }
}

export const AgentCursorNode = memo(function AgentCursorNode({ data }: AgentCursorProps) {
  const { agent, cursor, isColliding, onFocusAgent } = data;
  const visual = statusVisual(agent.state);
  const needsHuman = agent.state === 'waiting' || agent.state === 'blocked';
  const bubbleText = cursor?.actionLabel ?? '在线协作中';

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.88 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 24 }}
      onClick={(e) => {
        e.stopPropagation();
        onFocusAgent(agent);
      }}
      className={`group relative select-none cursor-pointer ${
        agent.state === 'disconnected' ? 'opacity-60 grayscale' : ''
      }`}
    >
      {/* Anchor handles for red collision arcs & delegation handoff arcs */}
      <Handle
        type="source"
        position={Position.Right}
        className="!left-2 !top-2 !h-2 !w-2 !border-0 !bg-transparent !opacity-0"
      />
      <Handle
        type="target"
        position={Position.Left}
        className="!left-2 !top-2 !h-2 !w-2 !border-0 !bg-transparent !opacity-0"
      />

      {/* Classic Figma Multiplayer Cursor Tip */}
      <div className="relative flex items-start">
        <svg
          width="22"
          height="24"
          viewBox="0 0 22 24"
          fill="none"
          aria-hidden="true"
          className="-ml-1 -mt-1 shrink-0 drop-shadow-[0_3px_6px_rgba(15,23,42,0.22)] transition-transform duration-200 group-hover:scale-110"
        >
          <path
            d="M3.2 2.4L19.4 10.6L11.8 13.1L8.9 20.8L3.2 2.4Z"
            fill={agent.color}
            stroke="#FFFFFF"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>

        {/* Multiplayer Nameplate + Avatar Halo + Model Badge */}
        <div className="-ml-1 mt-3 flex flex-col items-start gap-1.5">
          <div
            style={{ backgroundColor: agent.color }}
            className={`flex items-center gap-2 rounded-full py-1 pl-1.5 pr-2.5 text-white shadow-[0_8px_20px_rgba(15,23,42,0.18)] ring-2 ${
              isColliding ? 'ring-red-400' : 'ring-white'
            }`}
          >
            {/* Avatar circle with breathing status halo */}
            <div
              className={`relative flex h-6 w-6 items-center justify-center rounded-full bg-white/20 text-[10px] font-bold tracking-tight ring-2 ${visual.ringClass}`}
            >
              {agent.avatarLabel}
              <span
                style={{ backgroundColor: visual.dotColor }}
                className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center rounded-full ring-2 ring-white"
              >
                {agent.state === 'done' && <Check className="h-1.5 w-1.5 text-white stroke-[3]" />}
              </span>
            </div>

            <span className="max-w-[110px] truncate text-xs font-semibold leading-none">
              {agent.name}
            </span>

            <span className="rounded-full bg-black/20 px-1.5 py-0.5 text-[10px] font-medium leading-none text-white/95">
              {agent.modelBadge}
            </span>

            {needsHuman && (
              <span
                className={`ml-0.5 inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                  agent.state === 'blocked'
                    ? 'bg-red-500 text-white animate-pulse'
                    : 'bg-amber-300 text-amber-950 animate-bounce'
                }`}
              >
                {agent.state === 'blocked' ? (
                  <OctagonAlert className="h-3 w-3" />
                ) : (
                  <Hand className="h-3 w-3" />
                )}
                {agent.state === 'blocked' ? '阻塞' : '举手'}
              </span>
            )}

            {agent.state === 'disconnected' && <WifiOff className="h-3 w-3 text-white/80" />}
          </div>

          {/* Live Action Speech Bubble */}
          <div
            className={`max-w-[235px] rounded-xl border px-2.5 py-1.5 text-[11.5px] leading-snug shadow-[0_6px_18px_rgba(15,23,42,0.09)] backdrop-blur-md ${
              needsHuman
                ? 'border-amber-300 bg-amber-50/96 font-medium text-amber-950'
                : isColliding
                  ? 'border-red-300 bg-red-50/96 font-medium text-red-900'
                  : 'border-slate-200/90 bg-white/96 text-slate-700'
            }`}
          >
            <div className="truncate" title={bubbleText}>
              {bubbleText}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
});
