import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CollabStateMachine,
  GitScanAdapter,
  HostApiAdapter,
  OrcaCliAdapter,
  detectWorktreeConflicts,
  parseGitDiffNumstat,
  parseGitStatusPorcelain,
  parseOrcaWorktreePsPayload,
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

describe('Tier 1C GitScanAdapter — 真实 Git Worktree 扫描、故障保留与碰撞去重', () => {
  it('解析 porcelain（传统换行与 -z NUL 分隔中文/空格/引号/重命名）与 diff --numstat -z', () => {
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
    expect(changes[2]?.renamedFrom).toBe('src/old.ts');
    expect(changes[3]?.untracked).toBe(true);

    // Should-fix 6: NUL-delimited `-z` output with Chinese names, spaces, quotes, and rename source path
    const zStatus =
      ' M src/中文 模块/auth "v2".ts\0' +
      'R  src/billing/new name.ts\0src/billing/old name.ts\0' +
      '?? docs/说明 2026.md\0';
    const zChanges = parseGitStatusPorcelain(zStatus);
    expect(zChanges).toHaveLength(3);
    expect(zChanges[0]?.filePath).toBe('src/中文 模块/auth "v2".ts');
    expect(zChanges[1]?.filePath).toBe('src/billing/new name.ts');
    expect(zChanges[1]?.renamedFrom).toBe('src/billing/old name.ts');
    expect(zChanges[2]?.filePath).toBe('docs/说明 2026.md');

    const zNumstat =
      '12\t4\tsrc/中文 模块/auth "v2".ts\0' +
      '7\t2\t\0src/billing/old name.ts\0src/billing/new name.ts\0' +
      '-\t-\tassets/logo.png\0';
    const stats = parseGitDiffNumstat(zNumstat);
    expect(stats.get('src/中文 模块/auth "v2".ts')).toEqual({ added: 12, removed: 4 });
    expect(stats.get('src/billing/new name.ts')).toEqual({ added: 7, removed: 2 });
    expect(stats.get('assets/logo.png')).toEqual({ added: 0, removed: 0 });
  });

  it('在真实双 Git Worktree 磁盘目录上检出跨分支同文件碰撞，且重复物理工作树不误报', async () => {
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

    git(['worktree', 'add', '-b', 'feat/billing', wt2]);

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

    expect(scan1.status).toBe('ok');
    expect(scan2.status).toBe('ok');
    expect(scan1.isGitRepo).toBe(true);
    expect(scan2.isGitRepo).toBe(true);
    expect(scan1.repoKey).toBeTruthy();
    expect(scan1.repoKey).toBe(scan2.repoKey);
    expect(scan1.worktreeKey).not.toBe(scan2.worktreeKey);

    const ws1 = {
      id: 'wt-main',
      projectId: 'p1',
      projectName: 'repo',
      name: 'main',
      path: mainRepo,
      branch: scan1.branch,
      kind: 'worktree' as const,
      hostId: 'local',
      repoKey: scan1.repoKey,
      worktreeKey: scan1.worktreeKey,
      isGitRepo: true,
      dirtyFiles: scan1.dirtyFiles,
      modules: scan1.modules,
      testStatus: 'unknown' as const,
      lastActivityAt: null
    };
    const ws2 = {
      id: 'wt-billing',
      projectId: 'p1',
      projectName: 'repo',
      name: 'feat-billing',
      path: wt2,
      branch: scan2.branch,
      kind: 'worktree' as const,
      hostId: 'local',
      repoKey: scan2.repoKey,
      worktreeKey: scan2.worktreeKey,
      isGitRepo: true,
      dirtyFiles: scan2.dirtyFiles,
      modules: scan2.modules,
      testStatus: 'unknown' as const,
      lastActivityAt: null
    };

    // Real 2 distinct worktrees -> conflict detected (warning severity when no active agent)
    const conflicts = detectWorktreeConflicts([ws1, ws2], []);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0]?.filePath).toBe('src/auth/middleware.ts');
    expect(conflicts[0]?.severity).toBe('warning');
    expect(conflicts[0]?.participants).toHaveLength(2);

    // Blocker 9 regression: two workspace IDs pointing to the EXACT same physical worktree -> 0 conflicts!
    const duplicateAliasWs = { ...ws1, id: 'wt-main-alias', name: 'main-alias' };
    const duplicateConflicts = detectWorktreeConflicts([ws1, duplicateAliasWs], []);
    expect(duplicateConflicts).toHaveLength(0);
  });

  it('Blocker 9: git status 超时返回 error、保留上次碰撞告警、标为 stale 并降级 gitScan', async () => {
    const dir1 = createTempDir('fc-timeout-1-');
    const dir2 = createTempDir('fc-timeout-2-');

    const timeoutError = Object.assign(new Error('Command timed out'), {
      killed: true,
      code: 'ETIMEDOUT',
      signal: 'SIGTERM'
    });

    const scanResult = await scanWorkspaceGit('wt-1', dir1, {
      runner: async (args) => {
        if (args[0] === 'rev-parse' && args[1] === '--git-common-dir') {
          return { stdout: '/repos/acme/.git\n', stderr: '' };
        }
        if (args[0] === 'rev-parse' && args[1] === '--show-toplevel') {
          return { stdout: `${dir1}\n`, stderr: '' };
        }
        if (args[0] === 'status') {
          throw timeoutError;
        }
        return { stdout: 'feat/auth\n', stderr: '' };
      }
    });

    expect(scanResult.status).toBe('error');
    expect(scanResult.error).toContain('超时');

    // Verify CollabStateMachine preserves previous dirtyFiles & conflict on scan error
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    sm.ingestProjectsAndWorkspaces(
      [{ id: 'p1', name: 'acme', path: '/repos/acme', hostId: 'local', kind: 'git' }],
      [
        {
          id: 'wt-1',
          projectId: 'p1',
          projectName: 'acme',
          name: 'wt-1',
          path: dir1,
          branch: 'feat/auth',
          kind: 'worktree',
          hostId: 'local',
          repoKey: '/repos/acme/.git',
          worktreeKey: dir1,
          isGitRepo: true,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown',
          lastActivityAt: null
        },
        {
          id: 'wt-2',
          projectId: 'p1',
          projectName: 'acme',
          name: 'wt-2',
          path: dir2,
          branch: 'feat/billing',
          kind: 'worktree',
          hostId: 'local',
          repoKey: '/repos/acme/.git',
          worktreeKey: dir2,
          isGitRepo: true,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown',
          lastActivityAt: null
        }
      ],
      now
    );

    const initial = sm.applyGitScan(
      [
        {
          workspaceId: 'wt-1',
          workspacePath: dir1,
          status: 'ok',
          isGitRepo: true,
          repoKey: '/repos/acme/.git',
          worktreeKey: dir1,
          branch: 'feat/auth',
          dirtyFiles: [
            { filePath: 'src/auth/middleware.ts', statusCode: ' M', added: 10, removed: 2, staged: false, untracked: false }
          ],
          modules: ['src/auth'],
          scannedAt: now + 1000
        },
        {
          workspaceId: 'wt-2',
          workspacePath: dir2,
          status: 'ok',
          isGitRepo: true,
          repoKey: '/repos/acme/.git',
          worktreeKey: dir2,
          branch: 'feat/billing',
          dirtyFiles: [
            { filePath: 'src/auth/middleware.ts', statusCode: ' M', added: 5, removed: 1, staged: false, untracked: false }
          ],
          modules: ['src/auth'],
          scannedAt: now + 1000
        }
      ],
      now + 1000,
      { scanGeneration: 1 }
    );
    expect(initial.conflicts).toHaveLength(1);
    expect(initial.sourceHealth.gitScan.status).toBe('connected');

    // Now wt-1 times out: conflict MUST remain, wt-1 marked scanStale, gitScan degraded!
    const afterTimeout = sm.applyGitScan([scanResult], now + 3000, { scanGeneration: 2 });
    expect(afterTimeout.conflicts).toHaveLength(1);
    expect(afterTimeout.sourceHealth.gitScan.status).toBe('degraded');
    const ws1After = afterTimeout.workspaces.find((w) => w.id === 'wt-1');
    expect(ws1After?.scanStale).toBe(true);
    expect(ws1After?.dirtyFiles).toHaveLength(1);

    // Stale older scanGeneration (gen 1 arriving after gen 2) is ignored!
    const afterStaleGen = sm.applyGitScan(
      [
        {
          workspaceId: 'wt-1',
          workspacePath: dir1,
          status: 'ok',
          isGitRepo: true,
          repoKey: '/repos/acme/.git',
          worktreeKey: dir1,
          branch: 'feat/auth',
          dirtyFiles: [],
          modules: [],
          scannedAt: now + 500
        }
      ],
      now + 4000,
      { scanGeneration: 1 }
    );
    expect(afterStaleGen.conflicts).toHaveLength(1);
  });

  it('Blocker 9: 扫描期间删除工作区或变更路径时安全忽略过期异步扫描结果', async () => {
    const dir1 = createTempDir('fc-delete-1-');
    let releaseScan!: () => void;
    const scanBarrier = new Promise<void>((resolve) => {
      releaseScan = resolve;
    });

    const sm = new CollabStateMachine({ mode: 'watch' });
    sm.ingestProjectsAndWorkspaces(
      [{ id: 'p1', name: 'acme', path: dir1, hostId: 'local', kind: 'git' }],
      [
        {
          id: 'wt-1',
          projectId: 'p1',
          projectName: 'acme',
          name: 'wt-1',
          path: dir1,
          branch: 'main',
          kind: 'worktree',
          hostId: 'local',
          repoKey: null,
          isGitRepo: true,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown',
          lastActivityAt: null
        }
      ],
      1000
    );

    const adapter = new GitScanAdapter({
      getWorkspaces: () => sm.getWorkspacesForScan(),
      runner: async (args) => {
        await scanBarrier;
        if (args[1] === '--git-common-dir') return { stdout: `${dir1}/.git\n`, stderr: '' };
        if (args[1] === '--show-toplevel') return { stdout: `${dir1}\n`, stderr: '' };
        if (args[0] === 'status') return { stdout: ' M src/a.ts\0', stderr: '' };
        return { stdout: '', stderr: '' };
      },
      onScanResults: (results, scanGeneration) => {
        sm.applyGitScan(results, 2000, { scanGeneration });
      }
    });

    const scanPromise = adapter.scanOnce(1500);
    // Workspace is deleted while scan is in-flight
    sm.ingestProjectsAndWorkspaces([], [], 1600);
    releaseScan();
    await scanPromise;

    expect(sm.getSnapshot().workspaces).toHaveLength(0);
    expect(sm.getSnapshot().conflicts).toHaveLength(0);
  });

  it('非 Git 目录返回 not-git，不存在路径返回 error，均不抛异常', async () => {
    const plainDir = createTempDir('fc-nongit-');
    writeFileSync(path.join(plainDir, 'readme.txt'), 'hello');

    const nonGit = await scanWorkspaceGit('ws-plain', plainDir);
    expect(nonGit.status).toBe('not-git');
    expect(nonGit.isGitRepo).toBe(false);
    expect(nonGit.dirtyFiles).toEqual([]);

    const missing = await scanWorkspaceGit('ws-missing', path.join(plainDir, 'nope'));
    expect(missing.status).toBe('error');
    expect(missing.isGitRepo).toBe(false);
    expect(missing.error).toBeTruthy();
  });

  it('回归 3: 损坏的 .git（目录元数据损坏 / worktree gitfile 损坏 / folder workspace 接入的 Git 目录损坏）保留冲突并标为 degraded', async () => {
    const base = createTempDir('fc-corrupt-git-');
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
    git(['worktree', 'add', '-b', 'feat/billing', wt2]);

    // Both worktrees modify the same file -> real cross-worktree conflict
    writeFileSync(path.join(mainRepo, 'src/auth/middleware.ts'), 'export const check = () => "main-edit";\n');
    writeFileSync(path.join(wt2, 'src/auth/middleware.ts'), 'export const check = () => "billing-edit";\n');

    const now = 1_700_000_000_000;
    const sm = new CollabStateMachine({ mode: 'watch' });
    const folderSubdir = path.join(mainRepo, 'src');

    // Register mainRepo/src as a `folder` workspace pointing into a Git repo + wt2 as a `worktree`
    const makeWorkspaces = () => [
      {
        id: 'folder-git',
        projectId: 'p1',
        projectName: 'repo',
        name: 'src-folder',
        path: folderSubdir,
        branch: null,
        kind: 'folder' as const,
        hostId: 'local',
        repoKey: null,
        isGitRepo: false,
        dirtyFiles: [],
        modules: [],
        testStatus: 'unknown' as const,
        lastActivityAt: null
      },
      {
        id: 'wt-billing',
        projectId: 'p1',
        projectName: 'repo',
        name: 'feat-billing',
        path: wt2,
        branch: 'feat/billing',
        kind: 'worktree' as const,
        hostId: 'local',
        repoKey: null,
        isGitRepo: true,
        dirtyFiles: [],
        modules: [],
        testStatus: 'unknown' as const,
        lastActivityAt: null
      }
    ];

    sm.ingestProjectsAndWorkspaces(
      [{ id: 'p1', name: 'repo', path: mainRepo, hostId: 'local', kind: 'git' }],
      makeWorkspaces(),
      now
    );

    const initialScans = await Promise.all([
      scanWorkspaceGit('folder-git', folderSubdir, { now: now + 1000 }),
      scanWorkspaceGit('wt-billing', wt2, { now: now + 1000 })
    ]);
    const afterInitial = sm.applyGitScan(initialScans, now + 1000, { scanGeneration: 1 });
    expect(afterInitial.conflicts).toHaveLength(1);
    expect(afterInitial.conflicts[0]?.filePath).toBe('src/auth/middleware.ts');
    expect(afterInitial.sourceHealth.gitScan.status).toBe('connected');
    expect(afterInitial.workspaces.find((w) => w.id === 'folder-git')?.isGitRepo).toBe(true);

    // Subsequent workspace poll with `kind: 'folder', isGitRepo: false` MUST preserve Git enrichment & conflict
    const afterRefresh = sm.ingestProjectsAndWorkspaces(
      [{ id: 'p1', name: 'repo', path: mainRepo, hostId: 'local', kind: 'git' }],
      makeWorkspaces(),
      now + 1500
    );
    expect(afterRefresh.workspaces.find((w) => w.id === 'folder-git')?.isGitRepo).toBe(true);
    expect(afterRefresh.conflicts).toHaveLength(1);

    // 1. Corrupt mainRepo/.git/HEAD (real git emits `fatal: not a git repository (or any of the parent directories): .git`)
    writeFileSync(path.join(mainRepo, '.git', 'HEAD'), 'corrupted-head\n');
    const corruptMainScan = await scanWorkspaceGit('folder-git', folderSubdir, { now: now + 2000 });
    expect(corruptMainScan.status).toBe('error');
    expect(corruptMainScan.error).toContain('Git 元数据损坏');

    const afterCorruptHead = sm.applyGitScan([corruptMainScan], now + 2000, { scanGeneration: 2 });
    expect(afterCorruptHead.conflicts).toHaveLength(1);
    expect(afterCorruptHead.sourceHealth.gitScan.status).toBe('degraded');
    expect(afterCorruptHead.workspaces.find((w) => w.id === 'folder-git')?.scanStale).toBe(true);
    expect(afterCorruptHead.workspaces.find((w) => w.id === 'folder-git')?.dirtyFiles).toHaveLength(1);

    // 2. Delete mainRepo/.git/HEAD completely while .git directory still exists -> STILL degraded, NOT not-git
    unlinkSync(path.join(mainRepo, '.git', 'HEAD'));
    const deletedHeadScan = await scanWorkspaceGit('folder-git', mainRepo, { now: now + 2500 });
    expect(deletedHeadScan.status).toBe('error');

    // 3. Corrupt worktree `.git` gitfile to point to a missing admin dir -> STILL error + degraded + conflicts preserved
    writeFileSync(path.join(wt2, '.git'), 'gitdir: /nonexistent/corrupted-worktree\n');
    const corruptWtScan = await scanWorkspaceGit('wt-billing', wt2, { now: now + 3000 });
    expect(corruptWtScan.status).toBe('error');

    const afterCorruptWt = sm.applyGitScan([corruptWtScan], now + 3000, { scanGeneration: 3 });
    expect(afterCorruptWt.conflicts).toHaveLength(1);
    expect(afterCorruptWt.sourceHealth.gitScan.status).toBe('degraded');
    expect(afterCorruptWt.workspaces.find((w) => w.id === 'wt-billing')?.scanStale).toBe(true);
  });
});

describe('Tier 1B OrcaCliAdapter — 真实 taskId 门控契约、逐行 Zod 容错与 children 优先', () => {
  it('使用真实 Orca orchestration gate-list（taskId 结构）关联 Agent 并展示未绑定 gate，且支持故障恢复', async () => {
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
                        orchestration: { taskId: 'task-42', dispatchId: 'disp-1' },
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
                gates: [
                  { id: 'g1', taskId: 'task-42', question: '确认执行数据库迁移？', status: 'open' },
                  { id: 'g2', taskId: 'task-orphan', question: '确认发布灰度？', status: 'open' }
                ]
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

    const first = await adapter.pollOnce(1000);
    expect(first).toBeNull();
    expect(onUnavailable).toHaveBeenCalledTimes(1);

    offline = false;
    const second = await adapter.pollOnce(2000);
    expect(second).not.toBeNull();
    expect(onRecovered).toHaveBeenCalledTimes(1);
    expect(onData).toHaveBeenCalledTimes(1);
    expect(second?.agents[0]?.taskId).toBe('task-42');
    // Real Orca `taskId` gate correlated cleanly
    expect(second?.gateNotesByAgent.get('pane-1')).toBe('确认执行数据库迁移？');
    expect(second?.gateNotesByAgent.get('task-42')).toBe('确认执行数据库迁移？');
    // Unmatched gate surfaces explicitly instead of disappearing
    expect(second?.unboundGates).toHaveLength(1);
    expect(second?.unboundGates[0]?.reason).toBe('确认发布灰度？');
  });

  it('Should-fix 5: 单个异常 Agent 不导致整棵 worktree 丢失，且优先使用 children、unverifiable 映射为 disconnected', () => {
    const payload = parseOrcaWorktreePsPayload({
      ok: true,
      result: {
        worktrees: [
          {
            worktreeId: 'wt-healthy',
            repo: 'acme',
            path: '/repos/acme',
            agents: [
              // Bad agent (invalid stateStartedAt type) should only skip itself, not healthy sibling
              { paneKey: 'bad-agent', stateStartedAt: 'not-a-number' },
              {
                paneKey: 'good-agent',
                state: 'unverifiable',
                agentType: 'claude',
                displayName: 'Claude 主代理',
                children: [
                  {
                    id: 'child-1',
                    name: '审计子代理',
                    state: 'working',
                    membership: 'live',
                    operation: { toolName: 'Read', input: 'src/auth.ts' }
                  }
                ],
                subagents: [{ id: 'legacy-ignored', name: '旧字段不应出现', state: 'working' }]
              }
            ]
          }
        ]
      }
    });

    expect(payload.envelopeValid).toBe(true);
    expect(payload.partialErrors.length).toBe(1);
    expect(payload.workspaces).toHaveLength(1);
    expect(payload.agents.map((a) => a.id)).toEqual(['good-agent', 'child-1']);
    expect(payload.agents[0]?.state).toBe('disconnected');
    expect(payload.agents[1]?.parentAgentId).toBe('good-agent');
  });
});

describe('Tier 1A HostApiAdapter — 真实 Orca 规范 ID、异步代次保护与生命周期', () => {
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

    const focus = await adapter.focusTarget({ workspaceId: 'wt-1', terminalId: 'term-1' });
    expect(focus).toEqual({ focused: true, via: 'workspace.open' });

    adapter.stop();
  });

  it('Blocker 8: identity:... 规范工作区 ID、空工作区清除门控、过期轮询拒覆盖与单工作区失败保留', async () => {
    const eventHandlers = new Map<string, (payload: unknown) => void>();
    const hookHandlers = new Map<string, (event: unknown, next: () => unknown) => unknown>();

    let workspacesData: Array<Record<string, unknown>> = [
      {
        id: 'identity:local:wt-1',
        kind: 'worktree',
        name: 'auth',
        projectId: 'p1',
        path: '/acme/wt-1',
        branch: 'feat/auth',
        hostId: 'local'
      }
    ];
    let agentsByWs: Record<string, Array<Record<string, unknown>> | Error> = {
      'identity:local:wt-1': [
        {
          sessionId: 'sess-1',
          terminalId: 'term-1',
          title: 'Claude',
          agent: 'claude',
          state: 'working',
          stateStartedAt: 1000
        }
      ]
    };
    let delayAgentsList: Promise<void> | null = null;

    const mockOrca: OrcaHostBridge = {
      api: { major: 1, minor: 10 },
      host: {
        has: (m) => ['project.list', 'workspace.list', 'agents.list'].includes(m),
        call: (async (method: string, params?: Record<string, unknown>) => {
          if (method === 'project.list') {
            return { projects: [{ id: 'p1', name: 'acme', kind: 'git', hostId: 'local', path: '/acme' }] };
          }
          if (method === 'workspace.list') {
            return { workspaces: workspacesData };
          }
          if (method === 'agents.list') {
            if (delayAgentsList) await delayAgentsList;
            const wsId = String(params?.workspaceId ?? '');
            const entry = agentsByWs[wsId];
            if (entry instanceof Error) throw entry;
            return { agents: entry ?? [] };
          }
          return {};
        }) as OrcaHostBridge['host']['call']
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

    // 1. Tool hook passes raw worktree ID (`wt-raw-1`) while agent belongs to canonical `identity:local:wt-1`
    hookHandlers.get('agent.tool.before')?.(
      {
        agent: 'claude',
        workspaceId: 'wt-raw-1',
        terminalId: 'term-1',
        tool: 'Edit',
        input: { file_path: '/acme/wt-1/src/auth.ts' }
      },
      () => undefined
    );
    const afterHook = sm.getSnapshot();
    expect(afterHook.agents[0]?.workspaceId).toBe('identity:local:wt-1');
    expect(afterHook.cursors[0]?.workspaceId).toBe('identity:local:wt-1');
    expect(afterHook.cursors[0]?.filePath).toBe('src/auth.ts');

    // 2. Slow poll started at t=2000 must NOT overwrite newer real-time `blocked` event at t=2500
    let releaseSlowPoll!: () => void;
    delayAgentsList = new Promise<void>((resolve) => {
      releaseSlowPoll = resolve;
    });
    const slowSync = adapter.syncOnce(2000);
    eventHandlers.get('agent.status.changed')?.({
      workspaceId: 'wt-raw-1',
      workspaceListId: 'identity:local:wt-1',
      terminalId: 'term-1',
      sessionId: 'sess-1',
      state: 'blocked',
      receivedAt: 2500
    });
    releaseSlowPoll();
    await slowSync;
    delayAgentsList = null;

    const afterRace = sm.getSnapshot();
    expect(afterRace.agents[0]?.state).toBe('blocked');
    expect(afterRace.gates).toHaveLength(1);

    // 3. Single workspace `agents.list` failure preserves last trusted state and marks hostApi degraded
    agentsByWs['identity:local:wt-1'] = new Error('transient host timeout');
    const partialOk = await adapter.syncOnce(3000);
    expect(partialOk).toBe(false);
    const afterPartialFail = sm.getSnapshot();
    expect(afterPartialFail.agents[0]?.state).toBe('blocked');
    expect(afterPartialFail.sourceHealth.hostApi.status).toBe('degraded');

    // 4. Removing the last workspace (`workspaces: []`) runs replaceMissing and clears waiting/blocked gate!
    workspacesData = [];
    agentsByWs = {};
    const emptyOk = await adapter.syncOnce(4000);
    expect(emptyOk).toBe(true);
    const afterEmpty = sm.getSnapshot();
    expect(afterEmpty.workspaces).toHaveLength(0);
    expect(afterEmpty.gates).toHaveLength(0);
    expect(afterEmpty.agents[0]?.state).toBe('disconnected');

    adapter.stop();
  });

  it('Should-fix 3: 首次同步尚未完成时调用 stop()，同步结束后不泄漏轮询定时器也不写入过期数据', async () => {
    vi.useFakeTimers();
    try {
      let releaseInitial!: () => void;
      const initialGate = new Promise<void>((resolve) => {
        releaseInitial = resolve;
      });
      const callMock = vi.fn(async (method: string) => {
        if (method === 'workspace.list') {
          await initialGate;
          return {
            workspaces: [
              { id: 'wt-1', kind: 'worktree', name: 'auth', projectId: 'p1', path: '/acme/wt-1' }
            ]
          };
        }
        return { projects: [], agents: [] };
      });

      const mockOrca: OrcaHostBridge = {
        api: { major: 1, minor: 10 },
        host: {
          has: (m) => ['project.list', 'workspace.list', 'agents.list'].includes(m),
          call: callMock as OrcaHostBridge['host']['call']
        },
        events: { on: () => ({ dispose: () => undefined }) }
      };

      const sm = new CollabStateMachine({ mode: 'plugin' });
      const adapter = new HostApiAdapter(mockOrca, sm, { pollIntervalMs: 1000 });
      const startPromise = adapter.start();
      adapter.stop();
      releaseInitial();
      await startPromise;

      const callsAfterStop = callMock.mock.calls.length;
      await vi.advanceTimersByTimeAsync(5000);
      expect(callMock.mock.calls.length).toBe(callsAfterStop);
      expect(sm.getSnapshot().workspaces).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });
});
