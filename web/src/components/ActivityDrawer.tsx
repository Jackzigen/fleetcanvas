import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileCode2,
  Hand,
  Sparkles
} from 'lucide-react';
import type { ActivityEvent } from '../types';

interface ActivityDrawerProps {
  activities: ActivityEvent[];
}

function formatClock(ts: number): string {
  const date = new Date(ts);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function KindIcon({ kind }: { kind: ActivityEvent['kind'] }) {
  switch (kind) {
    case 'conflict':
      return <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-500" />;
    case 'gate':
      return <Hand className="h-3.5 w-3.5 shrink-0 text-amber-500" />;
    case 'test':
      return <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" />;
    case 'file':
      return <FileCode2 className="h-3.5 w-3.5 shrink-0 text-blue-500" />;
    case 'agent':
      return <Sparkles className="h-3.5 w-3.5 shrink-0 text-indigo-500" />;
    default:
      return <Activity className="h-3.5 w-3.5 shrink-0 text-slate-400" />;
  }
}

export function ActivityDrawer({ activities }: ActivityDrawerProps) {
  const [expanded, setExpanded] = useState(false);
  const visible = activities.slice(0, expanded ? 12 : 2);

  return (
    <div className="pointer-events-auto w-[340px] overflow-hidden rounded-2xl border border-slate-200/90 bg-white/94 shadow-[0_10px_28px_rgba(15,23,42,0.08)] backdrop-blur-md">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-3.5 py-2 text-left transition hover:bg-slate-50/80"
      >
        <div className="flex items-center gap-2">
          <Activity className="h-3.5 w-3.5 text-slate-500" />
          <span className="text-xs font-semibold text-slate-800">团队实时动态</span>
          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
            {activities.length}
          </span>
        </div>
        {expanded ? (
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        ) : (
          <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
        )}
      </button>

      <div className="max-h-[240px] divide-y divide-slate-100 overflow-y-auto border-t border-slate-100">
        {visible.length === 0 ? (
          <p className="px-3.5 py-2.5 text-xs text-slate-400">暂无协作动态，等待同事开工...</p>
        ) : (
          visible.map((item) => (
            <div key={item.id} className="flex items-start gap-2 px-3.5 py-2 text-[11.5px]">
              <div className="pt-0.5">
                <KindIcon kind={item.kind} />
              </div>
              <p className="min-w-0 flex-1 leading-snug text-slate-700">{item.message}</p>
              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                {formatClock(item.timestamp)}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
