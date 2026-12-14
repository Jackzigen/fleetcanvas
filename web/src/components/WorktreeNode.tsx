import { memo } from 'react';
import { Handle, Position, type Node, type NodeProps } from '@xyflow/react';
import {
  AlertTriangle,
  CheckCircle2,
  FileCode2,
  Folder,
  GitBranch,
  Loader2,
  XCircle
} from 'lucide-react';
import type { WorktreeCardFlowData } from '../layout/auto-layout';

type WorktreeNodeProps = NodeProps<Node<WorktreeCardFlowData, 'worktreeCard'>>;

function TestBadge({ status }: { status: WorktreeCardFlowData['workspace']['testStatus'] }) {
  if (status === 'passed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <CheckCircle2 className="h-3.5 w-3.5" />
        测试全绿
      </span>
    );
  }
  if (status === 'running') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700 ring-1 ring-blue-200">
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
        单测运行中
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-700 ring-1 ring-red-200">
        <XCircle className="h-3.5 w-3.5" />
        测试未通过
      </span>
    );
  }
  return null;
}

export const WorktreeNode = memo(function WorktreeNode({ data }: WorktreeNodeProps) {
  const { workspace, agents, conflictFiles, onFocusWorkspace } = data;
  const conflictSet = new Set(conflictFiles);
  const hasConflict = conflictFiles.length > 0;
  const visibleFiles = workspace.dirtyFiles.slice(0, 6);
  const hiddenCount = Math.max(0, workspace.dirtyFiles.length - visibleFiles.length);

  return (
    <div
      onClick={() => onFocusWorkspace(workspace.id)}
      className={`group relative w-[360px] cursor-pointer rounded-2xl border bg-white transition-all duration-200 ${
        hasConflict
          ? 'border-red-300 shadow-[0_12px_32px_rgba(239,68,68,0.14)] ring-2 ring-red-100'
          : 'border-slate-200/95 shadow-[0_8px_28px_rgba(15,23,42,0.06)] hover:border-slate-300 hover:shadow-[0_12px_32px_rgba(15,23,42,0.09)]'
      }`}
    >
      {/* Hidden center handles for worktree-level fallback edges */}
      <Handle
        type="source"
        position={Position.Right}
        className="!h-2 !w-2 !border-0 !bg-transparent !opacity-0"
      />
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2 !w-2 !border-0 !bg-transparent !opacity-0"
      />

      {/* Card Header */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 font-mono text-[11px] font-semibold ${
                hasConflict
                  ? 'bg-red-50 text-red-700 ring-1 ring-red-200'
                  : workspace.isGitRepo
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'bg-slate-100 text-slate-600'
              }`}
            >
              {workspace.isGitRepo ? (
                <GitBranch className="h-3 w-3 shrink-0" />
              ) : (
                <Folder className="h-3 w-3 shrink-0" />
              )}
              <span className="max-w-[165px] truncate">
                {workspace.branch ?? (workspace.isGitRepo ? '分离头指针' : '文件夹工作区')}
              </span>
            </span>
            <TestBadge status={workspace.testStatus} />
          </div>
          <h3 className="mt-1.5 truncate text-[13px] font-semibold text-slate-800">
            {workspace.name}
          </h3>
        </div>

        {/* Active Colleague Avatars Stack */}
        <div className="flex shrink-0 items-center -space-x-1.5 pt-0.5">
          {agents.slice(0, 4).map((agent) => (
            <span
              key={agent.id}
              title={`${agent.name}（${agent.modelBadge}）`}
              style={{ backgroundColor: agent.color }}
              className="flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold text-white ring-2 ring-white shadow-xs"
            >
              {agent.avatarLabel}
            </span>
          ))}
          {agents.length > 4 && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-700 ring-2 ring-white">
              +{agents.length - 4}
            </span>
          )}
        </div>
      </div>

      {/* Dirty Files / Module Territory List */}
      <div className="space-y-1.5 px-3.5 py-3">
        {visibleFiles.length === 0 ? (
          <div className="flex items-center justify-between rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-3 py-2.5 text-xs text-slate-400">
            <span>
              {workspace.isGitRepo ? '工作区暂无未提交修改' : '非 Git 文件夹（仅展示在线同事）'}
            </span>
            {workspace.modules[0] && (
              <span className="font-mono text-[11px] text-slate-400">{workspace.modules[0]}</span>
            )}
          </div>
        ) : (
          visibleFiles.map((file) => {
            const collided = conflictSet.has(file.filePath);
            return (
              <div
                key={file.filePath}
                className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs transition-colors ${
                  collided
                    ? 'bg-red-50/95 text-red-900 ring-1 ring-red-200'
                    : 'bg-slate-50/90 text-slate-700'
                }`}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  {collided ? (
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-500 animate-pulse" />
                  ) : (
                    <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  )}
                  <span className="truncate font-mono text-[11.5px]" title={file.filePath}>
                    {file.filePath}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px]">
                  {collided && (
                    <span className="rounded bg-red-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                      撞车
                    </span>
                  )}
                  {(file.added > 0 || file.removed > 0) && (
                    <span className="flex items-center gap-1 rounded-md bg-white px-1.5 py-0.5 shadow-2xs ring-1 ring-slate-200/70">
                      <span className="font-semibold text-emerald-600">+{file.added}</span>
                      <span className="font-semibold text-rose-500">-{file.removed}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}

        {hiddenCount > 0 && (
          <div className="px-1 text-right text-[11px] text-slate-400">
            其余 {hiddenCount} 个修改文件未展开
          </div>
        )}
      </div>
    </div>
  );
});
