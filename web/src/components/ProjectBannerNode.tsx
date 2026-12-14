import { memo } from 'react';
import type { Node, NodeProps } from '@xyflow/react';
import { AlertTriangle, FolderGit2, FolderOpen, Users } from 'lucide-react';
import type { ProjectBannerFlowData } from '../layout/auto-layout';

type ProjectBannerProps = NodeProps<Node<ProjectBannerFlowData, 'projectBanner'>>;

export const ProjectBannerNode = memo(function ProjectBannerNode({ data }: ProjectBannerProps) {
  const { project, workspaceCount, activeAgentCount, conflictCount } = data;

  return (
    <div className="flex items-center justify-between rounded-2xl border border-slate-200/90 bg-white/92 px-5 py-3 shadow-[0_6px_20px_rgba(15,23,42,0.05)] backdrop-blur-md">
      <div className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
          {project.kind === 'git' ? <FolderGit2 className="h-4.5 w-4.5" /> : <FolderOpen className="h-4.5 w-4.5" />}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold tracking-tight text-slate-900">
              {project.name}
            </span>
            <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {project.kind === 'git' ? 'Git 仓库' : '普通文件夹'}
            </span>
          </div>
          {project.path && (
            <p className="max-w-[380px] truncate text-[11px] text-slate-400">{project.path}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2.5 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-700">
          {workspaceCount} 个工作区
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-3 py-1 font-medium text-blue-700">
          <Users className="h-3.5 w-3.5" />
          {activeAgentCount} 位同事
        </span>
        {conflictCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 font-semibold text-red-600 ring-1 ring-red-200">
            <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />
            {conflictCount} 处文件碰撞
          </span>
        )}
      </div>
    </div>
  );
});
