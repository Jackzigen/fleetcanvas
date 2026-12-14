import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CollabStateMachine,
  HostApiAdapter,
  OrcaCliAdapter,
  detectWorktreeConflicts,
  parseGitDiffNumstat,
  parseGitStatusPorcelain,
  scanWorkspaceGit,
  type OrcaHostBridge
} from '../src/index.js';

const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('Tier 1C GitScanAdapter — 真实 Git Worktree 扫描与碰撞检测', () => {
  it('解析 porcelain 与 diff numstat（含重命名、未跟踪与二进制文件）', () => {
    const changes = parseGitStatusPorcelain(
      [' M src/auth.ts', 'A  src/new.ts', 'R  src/old.ts -> src/renamed.ts', '?? scratch/note.md'].join('\n')
    );
    expect(changes.map((c) => c.filePath)).toEqual([
      'src/auth.ts',
      'src/new.ts',
      'src/renamed.ts',
      'scratch/note.md'
    ]);
    expect(changes[1]?.staged).toBe(true);
    expect(changes[3]?.untracked).toBe(true);

    const stats = parseGitDiffNumstat('12\t4\tsrc/auth.ts\n-\t-\tassets/logo.png\n');
    expect(stats.get('src/auth.ts')).toEqual({ added: 12, removed: 4 });
    expect(stats.get('assets/logo.png')).toEqual({ added: 0, removed: 0 });
  });

  it('在真实双 Git Worktree 磁盘目录上检出跨分支同文件碰撞', async () => {
    const base = createTempDir('fc-git-');
    const mainRepo = path.join(base, 'repo-main');
    const wt2 = path.join(base, 'repo-wt-billing');
    mkdirSync(mainRepo, { recursive: true });

    const git = (args: string[], cwd = mainRepo) =>
      execFileSync('git', args, {
        cwd,
        stdio: 'pipe',
        env: {
          ...process.env,
          GIT_AUTHOR_NAME: 'FleetCanvas Test',
          GIT_AUTHOR_EMAIL: 'test@fleetcanvas.local',
          GIT_COMMITTER_NAME: 'FleetCanvas Test',
          GIT_COMMITTER_EMAIL: 'test@fleetcanvas.local'
        }
      });

    git(['init', '-b', 'main']);
    mkdirSync(path.join(mainRepo, 'src/auth'), { recursive: true });
    writeFileSync(path.join(mainRepo, 'src/auth/middleware.ts'), 'export const check = () => true;\n');
    git(['add', '.']);
    git(['commit', '-m', 'init']);

    // Create real second worktree on another branch
    git(['worktree', 'add', '-b', 'feat/billing', wt2]);

    // Both worktrees modify the EXACT same file
    writeFileSync(
      path.join(mainRepo, 'src/auth/middleware.ts'),
      'export const check = () => {\n  return "jwt-v2";\n};\n'
    );
    writeFileSync(
      path.join(wt2, 'src/auth/middleware.ts'),
      'export const check = () => {\n  return "billing-scope";\n};\n'
    );

    const [scan1, scan2] = await Promise.all([
      scanWorkspaceGit('wt-main', mainRepo),
      scanWorkspaceGit('wt-billing', wt2)
    ]);

    expect(scan1.isGitRepo).toBe(true);
    expect(scan2.isGitRepo).toBe(true);
    expect(scan1.repoKey).toBeTruthy();
    expect(scan1.repoKey).toBe(scan2.repoKey);
    expect(scan1.dirtyFiles.some((f) => f.filePath === 'src/auth/middleware.ts')).toBe(true);
    expect(scan2.dirtyFiles.some((f) => f.filePath === 'src/auth/middleware.ts')).toBe(true);

    const conflicts = detectWorktreeConflicts(
      [
        {
          id: 'wt-main',
          projectId: 'p1',
          projectName: 'repo',
          name: 'main',
          path: mainRepo,
          branch: scan1.branch,
          kind: 'worktree',
          hostId: 'local',
          repoKey: scan1.repoKey,
          isGitRepo: true,
          dirtyFiles: scan1.dirtyFiles,
          modules: scan1.modules,
          testStatus: 'unknown',
          lastActivityAt: null
        },
        {
          id: 'wt-billing',
          projectId: 'p1',
          projectName: 'repo',
          name: 'feat-billing',
          path: wt2,
          branch: scan2.branch,
          kind: 'worktree',
          hostId: 'local',
          repoKey: scan2.repoKey,
          isGitRepo: true,
          dirtyFiles: scan2.dirtyFiles,
          modules: scan2.modules,
          testStatus: 'unknown',
          lastActivityAt: null
        }
      ],
      []
    );

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.filePath).toBe('src/auth/middleware.ts');
    expect(conflicts[0]?.participants).toHaveLength(2);
  });

  it('非 Git 目录与不存在路径均安全降级不抛异常', async () => {
    const plainDir = createTempDir('fc-nongit-');
    writeFileSync(path.join(plainDir, 'readme.txt'), 'hello');

    const nonGit = await scanWorkspaceGit('ws-plain', plainDir);
    expect(nonGit.isGitRepo).toBe(false);
    expect(nonGit.dirtyFiles).toEqual([]);

    const missing = await scanWorkspaceGit('ws-missing', path.join(plainDir, 'nope'));
    expect(missing.isGitRepo).toBe(false);
    expect(missing.error).toBeTruthy();
  });
});

describe('Tier 1B OrcaCliAdapter — CLI 降级与恢复', () => {
  it('成功解析 worktree ps + gate-list，并在故障后自动恢复回调', async () => {
    let offline = true;
    const onData = vi.fn();
    const onUnavailable = vi.fn();
    const onRecovered = vi.fn();

    const adapter = new OrcaCliAdapter({
      runner: async (_bin, args) => {
        if (offline) {
          throw new Error('ENOENT: orca not running');
        }
        if (args[0] === 'status') {
          return { stdout: JSON.stringify({ ok: true, result: { ready: true } }), stderr: '' };
        }
        if (args[0] === 'worktree' && args[1] === 'ps') {
          return {
            stdout: JSON.stringify({
              ok: true,
              result: {
                worktrees: [
                  {
                    worktreeId: 'wt-1',
                    repoId: 'repo-1',
                    repo: 'acme',
                    path: '/repos/acme',
                    branch: 'feat/x',
                    agents: [
                      {
                        paneKey: 'pane-1',
                        address: 'term-1',
                        state: 'waiting',
                        agentType: 'claude',
                        displayName: 'Claude',
                        toolName: 'Edit',
                        toolInput: '{"file_path":"src/app.ts"}'
                      }
                    ]
                  }
                ]
              }
            }),
            stderr: ''
          };
        }
        if (args[0] === 'orchestration' && args[1] === 'gate-list') {
          return {
            stdout: JSON.stringify({
              ok: true,
              result: {
                gates: [{ id: 'g1', terminalId: 'term-1', question: '确认执行迁移？', status: 'open' }]
              }
            }),
            stderr: ''
          };
        }
        return { stdout: '{}', stderr: '' };
      },
      onData,
      onUnavailable,
      onRecovered
    });

    // 1. Offline poll degrades cleanly
    const first = await adapter.pollOnce(1000);
    expect(first).toBeNull();
    expect(onUnavailable).toHaveBeenCalledTimes(1);

    // 2. Orca restarts -> recovers cleanly
    offline = false;
    const second = await adapter.pollOnce(2000);
    expect(second).not.toBeNull();
    expect(onRecovered).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenCalledTimes(1);
    expect(second?.agents[0]?.state).toBe('waiting');
    expect(second?.gateNotesByAgent.get('term-1')).toBe('确认执行迁移？');
  });
});

describe('Tier 1A HostApiAdapter — 插件 Host API 适配与聚焦跳转', () => {
  it('同步项目/工作区/Agent、响应工具钩子，并支持 terminal.focus -> workspace.open 降级', async () => {
    const eventHandlers = new Map<string, (payload: unknown) => void>();
    const hookHandlers = new Map<string, (event: unknown, next: () => unknown) => unknown>();
    const callMock = vi.fn(async (method: string) => {
      switch (method) {
        case 'project.list':
          return { projects: [{ id: 'p1', name: 'acme', kind: 'git', hostId: 'local', path: '/acme' }] };
        case 'workspace.list':
          return {
            workspaces: [
              { id: 'wt-1', kind: 'worktree', name: 'auth', projectId: 'p1', path: '/acme/wt-1', branch: 'feat/auth', hostId: 'local' }
            ]
          };
        case 'agents.list':
          return {
            agents: [
              { terminalId: 'term-1', title: 'Claude', agent: 'claude', state: 'working', stateStartedAt: 1000 }
            ]
          };
        case 'terminal.focus':
          return { focused: false };
        case 'workspace.open':
          return { opened: true };
        default:
          return {};
      }
    });

    const mockOrca: OrcaHostBridge = {
      api: { major: 1, minor: 10 },
      host: {
        has: (m) => ['project.list', 'workspace.list', 'agents.list', 'terminal.focus', 'workspace.open'].includes(m),
        call: callMock as OrcaHostBridge['host']['call']
      },
      events: {
        on: (ev, fn) => {
          eventHandlers.set(ev, fn);
          return { dispose: () => eventHandlers.delete(ev) };
        }
      },
      hooks: {
        on: (hk, fn) => {
          hookHandlers.set(hk, fn);
          return { dispose: () => hookHandlers.delete(hk) };
        }
      }
    };

    const sm = new CollabStateMachine({ mode: 'plugin' });
    const adapter = new HostApiAdapter(mockOrca, sm, { pollIntervalMs: 60_000 });
    await adapter.start();

    expect(sm.getSnapshot().agents).toHaveLength(1);

    // Fire observational tool hook -> must return undefined (never block Orca)
    const hookReturn = hookHandlers.get('agent.tool.before')?.(
      {
        agent: 'claude',
        workspaceId: 'wt-1',
        terminalId: 'term-1',
        tool: 'Edit',
        input: { file_path: '/acme/wt-1/src/login.ts' }
      },
      () => undefined
    );
    expect(hookReturn).toBeUndefined();
    expect(sm.getSnapshot().cursors[0]?.filePath).toBe('src/login.ts');

    // Focus falls back from terminal.focus (focused: false) to workspace.open
    const focus = await adapter.focusTarget({ workspaceId: 'wt-1', terminalId: 'term-1' });
    expect(focus).toEqual({ focused: true, via: 'workspace.open' });

    adapter.stop();
  });
});
