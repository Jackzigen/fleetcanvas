import { AnimatePresence, motion } from 'framer-motion';
import { CheckCircle2, Crosshair, ExternalLink, Hand, OctagonAlert, ShieldCheck } from 'lucide-react';
import type { BridgeMode, DecisionGate } from '../types';

interface GateIslandProps {
  gates: DecisionGate[];
  mode: BridgeMode;
  now: number;
  onLocateAgent: (agentId: string) => void;
  onJumpToTerminal: (gate: DecisionGate) => void;
  onApproveDemoGate: (agentId: string) => void;
}

function formatWaitAge(waitingSince: number, now: number): string {
  const sec = Math.max(0, Math.floor((now - waitingSince) / 1000));
  if (sec < 60) return `已等 ${sec} 秒`;
  const min = Math.floor(sec / 60);
  return `已等 ${min} 分 ${sec % 60} 秒`;
}

export function GateIsland({
  gates,
  mode,
  now,
  onLocateAgent,
  onJumpToTerminal,
  onApproveDemoGate
}: GateIslandProps) {
  if (gates.length === 0) {
    return (
      <div
        data-testid="gate-island-clear"
        className="flex items-center gap-2 rounded-full border border-emerald-200/90 bg-white/94 px-3.5 py-2 text-xs font-medium text-emerald-700 shadow-[0_8px_24px_rgba(15,23,42,0.08)] backdrop-blur-md"
      >
        <ShieldCheck className="h-4 w-4 text-emerald-500" />
        <span>全部顺畅 · 暂无待我拍板</span>
      </div>
    );
  }

  return (
    <motion.aside
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      data-testid="gate-island"
      className="w-[330px] overflow-hidden rounded-2xl border border-amber-300/90 bg-white/96 shadow-[0_14px_36px_rgba(245,158,11,0.18)] backdrop-blur-md"
    >
      <div className="flex items-center justify-between border-b border-amber-100 bg-gradient-to-r from-amber-50 to-orange-50/70 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-amber-500" />
          </span>
          <span className="text-xs font-bold text-amber-950">待我拍板</span>
        </div>
        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
          {gates.length} 项待处理
        </span>
      </div>

      <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto">
        <AnimatePresence initial={false}>
          {gates.map((gate) => (
            <motion.div
              key={gate.id}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="p-3.5 transition-colors hover:bg-amber-50/40"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    style={{ backgroundColor: gate.agentColor }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white shadow-2xs"
                  >
                    {gate.state === 'blocked' ? (
                      <OctagonAlert className="h-3.5 w-3.5" />
                    ) : (
                      <Hand className="h-3.5 w-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-semibold text-slate-900">
                        {gate.agentName}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {gate.modelBadge}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[10.5px] text-slate-400">
                      {gate.branch ?? gate.workspaceName}
                    </p>
                  </div>
                </div>
                <span className="shrink-0 text-[10.5px] font-medium text-amber-700">
                  {formatWaitAge(gate.waitingSince, now)}
                </span>
              </div>

              <p className="mt-2 rounded-xl bg-amber-50/80 px-2.5 py-1.5 text-xs leading-relaxed text-amber-950">
                {gate.reason}
              </p>

              <div className="mt-2.5 flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onLocateAgent(gate.agentId)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Crosshair className="h-3 w-3" />
                  定位画布
                </button>
                <button
                  type="button"
                  onClick={() => onJumpToTerminal(gate)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-slate-800"
                >
                  <ExternalLink className="h-3 w-3" />
                  跳回终端
                </button>
                {mode === 'demo' && (
                  <button
                    type="button"
                    onClick={() => onApproveDemoGate(gate.agentId)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-emerald-500"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    放行
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}
