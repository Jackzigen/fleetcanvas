import { describe, expect, it } from 'vitest';
import {
  CollabStateMachine,
  DemoScriptRunner,
  HostAgentRowSchema,
  HostWorkspaceSchema,
  parseOrcaWorktreePsPayload,
  type PresenceRecord,
  type ProjectGroup,
  type WorkspaceNode
} from '../src/index.js';

function makeProjectAndWorktrees(
  repoKey = '/repos/acme/.git'
): { projects: ProjectGroup[]; workspaces: WorkspaceNode[] } {
  return {
    projects: [
      {
        id: 'proj-1',
        name: 'acme',
        path: '/repos/acme',
        hostId: 'local',
        kind: 'git'
      }
    ],
    workspaces: [
      {
        id: 'wt-1',
        projectId: 'proj-1',
        projectName: 'acme',
        name: 'feat-auth',
        path: '/repos/acme-wt-1',
        branch: 'feat/auth',
        kind: 'worktree',
        hostId: 'local',
        repoKey,
        isGitRepo: true,
        dirtyFiles: [],
        modules: [],
        testStatus: 'unknown',
        lastActivityAt: null
      },
      {
        id: 'wt-2',
        projectId: 'proj-1',
        projectName: 'acme',
        name: 'feat-billing',
        path: '/repos/acme-wt-2',
        branch: 'feat/billing',
        kind: 'worktree',
        hostId: 'local',
        repoKey,
        isGitRepo: true,
        dirtyFiles: [],
        modules: [],
        testStatus: 'unknown',
        lastActivityAt: null
      }
    ]
  };
}

function makeAgent(overrides: Partial<PresenceRecord> = {}): PresenceRecord {
  const now = 1_700_000_000_000;
  return {
    id: 'agent-1',
    name: 'Claude 架构师',
    agentKind: 'claude',
    modelBadge: 'Claude',
    color: '#2563EB',
    avatarLabel: 'CL',
    state: 'working',
    workspaceId: 'wt-1',
    projectId: 'proj-1',
    terminalId: 'term-1',
    paneKey: 'pane-1',
    parentAgentId: null,
    taskTitle: '重构鉴权逻辑',
    stateStartedAt: now,
    lastSeenAt: now,
    testStatus: 'unknown',
    ...overrides
  };
}

describe('CollabStateMachine — 协作状态机跃迁单测', () => {
  it('1. Agent 启动上线进入 working 状态并记录动态流', () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);

    const snap = sm.ingestAgents([makeAgent()], now);
    expect(snap.agents).toHaveLength(1);
    expect(snap.agents[0]?.state).toBe('working');
    expect(snap.stats.workingCount).toBe(1);
    expect(snap.cursors).toHaveLength(1);
    expect(snap.activities[0]?.message).toContain('Claude 架构师');
  });

  it('2. 读写文件工具钩子驱动光标位置更新与中文气泡展示', () => {
    const sm = new CollabStateMachine({ mode: 'plugin' });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);
    sm.ingestAgents([makeAgent()], now);

    const afterRead = sm.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'wt-1',
        terminalId: 'term-1',
        tool: 'Read',
        input: { file_path: '/repos/acme-wt-1/src/auth/token.ts' }
      },
      now + 1000
    );
    expect(afterRead.cursors[0]?.filePath).toBe('src/auth/token.ts');
    expect(afterRead.cursors[0]?.modulePath).toBe('src/auth');
    expect(afterRead.cursors[0]?.actionLabel).toBe('正在查阅 token.ts');

    const afterEdit = sm.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'wt-1',
        terminalId: 'term-1',
        tool: 'Edit',
        input: { file_path: 'src/auth/middleware.ts' },
        lineDelta: { added: 38, removed: 12 }
      },
      now + 2000
    );
    expect(afterEdit.cursors[0]?.filePath).toBe('src/auth/middleware.ts');
    expect(afterEdit.cursors[0]?.actionLabel).toBe('正在改 middleware.ts (+38 -12)');
  });

  it('3. 子代理派生建立父子关联并生成 Handoff 脉冲连线', () => {
    const sm = new CollabStateMachine({ mode: 'plugin', handoffTtlMs: 8000 });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);
    sm.ingestAgents([makeAgent({ id: 'lead-1', name: 'Agy 队长' })], now);

    const snap = sm.applySubagentSpawn(
      {
        id: 'sub-1',
        name: 'Subagent 审计员',
        parentAgentId: 'lead-1',
        workspaceId: 'wt-1',
        taskTitle: '核查权限边界',
        filePath: 'src/auth/guard.ts',
        handoffLabel: '派单审计'
      },
      now + 500
    );

    expect(snap.agents).toHaveLength(2);
    const sub = snap.agents.find((a) => a.id === 'sub-1');
    expect(sub?.parentAgentId).toBe('lead-1');
    expect(sub?.modelBadge).toBe('子代理');
    expect(snap.handoffs).toHaveLength(1);
    expect(snap.handoffs[0]?.fromAgentId).toBe('lead-1');
    expect(snap.handoffs[0]?.toAgentId).toBe('sub-1');

    // Handoff expires cleanly after TTL
    const later = sm.sweepTimeouts(now + 10_000);
    expect(later.handoffs).toHaveLength(0);
  });

  it('4. 同仓库双 Worktree 修改同一文件触发碰撞告警，解决后自动清除', () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees('/repos/acme/.git');
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);
    sm.ingestAgents(
      [
        makeAgent({ id: 'a1', name: 'Claude', workspaceId: 'wt-1' }),
        makeAgent({ id: 'a2', name: 'Codex', workspaceId: 'wt-2', agentKind: 'codex' })
      ],
      now
    );

    const collided = sm.applyGitScan(
      [
        {
          workspaceId: 'wt-1',
          workspacePath: '/repos/acme-wt-1',
          isGitRepo: true,
          repoKey: '/repos/acme/.git',
          branch: 'feat/auth',
          dirtyFiles: [
            { filePath: 'src/auth/middleware.ts', statusCode: ' M', added: 20, removed: 4, staged: false, untracked: false }
          ],
          modules: ['src/auth'],
          scannedAt: now + 1000
        },
        {
          workspaceId: 'wt-2',
          workspacePath: '/repos/acme-wt-2',
          isGitRepo: true,
          repoKey: '/repos/acme/.git',
          branch: 'feat/billing',
          dirtyFiles: [
            { filePath: 'src/auth/middleware.ts', statusCode: ' M', added: 9, removed: 1, staged: false, untracked: false }
          ],
          modules: ['src/auth'],
          scannedAt: now + 1000
        }
      ],
      now + 1000
    );

    expect(collided.conflicts).toHaveLength(1);
    expect(collided.conflicts[0]?.filePath).toBe('src/auth/middleware.ts');
    expect(collided.conflicts[0]?.participants.map((p) => p.agentId).sort()).toEqual(['a1', 'a2']);
    expect(collided.stats.conflictCount).toBe(1);

    // Resolve collision in wt-2
    const cleared = sm.applyGitScan(
      [
        {
          workspaceId: 'wt-2',
          workspacePath: '/repos/acme-wt-2',
          isGitRepo: true,
          repoKey: '/repos/acme/.git',
          branch: 'feat/billing',
          dirtyFiles: [
            { filePath: 'src/billing/adapter.ts', statusCode: ' M', added: 15, removed: 0, staged: false, untracked: false }
          ],
          modules: ['src/billing'],
          scannedAt: now + 3000
        }
      ],
      now + 3000
    );
    expect(cleared.conflicts).toHaveLength(0);
    expect(cleared.stats.conflictCount).toBe(0);
  });

  it('5. 不同 Git 仓库修改同名文件不会误报碰撞', () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    workspaces[0]!.repoKey = '/repos/repo-a/.git';
    workspaces[1]!.repoKey = '/repos/repo-b/.git';
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);

    const snap = sm.applyGitScan(
      [
        {
          workspaceId: 'wt-1',
          workspacePath: '/repos/repo-a',
          isGitRepo: true,
          repoKey: '/repos/repo-a/.git',
          branch: 'main',
          dirtyFiles: [{ filePath: 'src/index.ts', statusCode: ' M', added: 5, removed: 1, staged: false, untracked: false }],
          modules: ['src'],
          scannedAt: now
        },
        {
          workspaceId: 'wt-2',
          workspacePath: '/repos/repo-b',
          isGitRepo: true,
          repoKey: '/repos/repo-b/.git',
          branch: 'main',
          dirtyFiles: [{ filePath: 'src/index.ts', statusCode: ' M', added: 3, removed: 0, staged: false, untracked: false }],
          modules: ['src'],
          scannedAt: now
        }
      ],
      now
    );

    expect(snap.conflicts).toHaveLength(0);
  });

  it('6. 审批等待/阻塞生成「待我拍板」浮岛项，放行后立即消除', () => {
    const sm = new CollabStateMachine({ mode: 'plugin' });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);
    sm.ingestAgents([makeAgent({ id: 'a1' })], now);

    const waiting = sm.applyAgentStatusChanged(
      {
        id: 'a1',
        workspaceId: 'wt-1',
        state: 'waiting',
        reason: '请求批准执行数据库迁移命令'
      },
      now + 1000
    );
    expect(waiting.gates).toHaveLength(1);
    expect(waiting.gates[0]?.state).toBe('waiting');
    expect(waiting.gates[0]?.reason).toBe('请求批准执行数据库迁移命令');
    expect(waiting.stats.waitingCount).toBe(1);

    const released = sm.resolveGate('a1', 'working', now + 5000);
    expect(released.gates).toHaveLength(0);
    expect(released.agents[0]?.state).toBe('working');

    // Blocker 5: Repeated resolveGate on non-waiting/blocked agent is strictly idempotent
    const versionAfterRelease = released.version;
    const activitiesAfterRelease = released.activities.length;
    const repeated = sm.resolveGate('a1', 'working', now + 6000);
    expect(repeated.version).toBe(versionAfterRelease);
    expect(repeated.activities.length).toBe(activitiesAfterRelease);
  });

  it('7. 心跳超时自动跃迁为 disconnected 并移除过期待办门控', () => {
    const sm = new CollabStateMachine({ mode: 'watch', agentTimeoutMs: 10_000 });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);
    sm.ingestAgents([makeAgent({ id: 'a1', state: 'waiting' })], now);

    const stillAlive = sm.sweepTimeouts(now + 9_000);
    expect(stillAlive.agents[0]?.state).toBe('waiting');

    const timedOut = sm.sweepTimeouts(now + 11_000);
    expect(timedOut.agents[0]?.state).toBe('disconnected');
    expect(timedOut.gates).toHaveLength(0);
    expect(timedOut.stats.disconnectedCount).toBe(1);
  });

  it('8. 空目录工作区（无文件、无 Agent）安全渲染不崩溃', () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    sm.ingestProjectsAndWorkspaces(
      [{ id: 'proj-empty', name: 'empty-dir', path: '/tmp/empty-dir', hostId: 'local', kind: 'folder' }],
      [
        {
          id: 'ws-empty',
          projectId: 'proj-empty',
          projectName: 'empty-dir',
          name: '空目录',
          path: '/tmp/empty-dir',
          branch: null,
          kind: 'folder',
          hostId: 'local',
          repoKey: null,
          isGitRepo: false,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown',
          lastActivityAt: null
        }
      ],
      now
    );

    const snap = sm.applyGitScan(
      [
        {
          workspaceId: 'ws-empty',
          workspacePath: '/tmp/empty-dir',
          isGitRepo: false,
          repoKey: null,
          branch: null,
          dirtyFiles: [],
          modules: [],
          scannedAt: now
        }
      ],
      now
    );

    expect(snap.workspaces).toHaveLength(1);
    expect(snap.workspaces[0]?.dirtyFiles).toEqual([]);
    expect(snap.conflicts).toEqual([]);
    expect(snap.stats.totalAgents).toBe(0);
  });

  it('9. 非 Git Folder Workspace 保持 isGitRepo=false 且不参与错误碰撞比对', () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    sm.ingestProjectsAndWorkspaces(
      [{ id: 'proj-notes', name: 'notes', path: '/tmp/notes', hostId: 'local', kind: 'folder' }],
      [
        {
          id: 'folder-1',
          projectId: 'proj-notes',
          projectName: 'notes',
          name: '资料目录 A',
          path: '/tmp/notes/a',
          branch: null,
          kind: 'folder',
          hostId: 'local',
          repoKey: null,
          isGitRepo: false,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown',
          lastActivityAt: null
        },
        {
          id: 'folder-2',
          projectId: 'proj-notes',
          projectName: 'notes',
          name: '资料目录 B',
          path: '/tmp/notes/b',
          branch: null,
          kind: 'folder',
          hostId: 'local',
          repoKey: null,
          isGitRepo: false,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown',
          lastActivityAt: null
        }
      ],
      now
    );

    const snap = sm.applyGitScan(
      [
        {
          workspaceId: 'folder-1',
          workspacePath: '/tmp/notes/a',
          isGitRepo: false,
          repoKey: null,
          branch: null,
          dirtyFiles: [],
          modules: [],
          scannedAt: now
        },
        {
          workspaceId: 'folder-2',
          workspacePath: '/tmp/notes/b',
          isGitRepo: false,
          repoKey: null,
          branch: null,
          dirtyFiles: [],
          modules: [],
          scannedAt: now
        }
      ],
      now
    );

    expect(snap.workspaces.every((w) => w.isGitRepo === false)).toBe(true);
    expect(snap.conflicts).toHaveLength(0);
  });

  it('10. Orca 重启恢复：断连标灰后重连无幽灵重复 Agent', () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = 1_700_000_000_000;
    const { projects, workspaces } = makeProjectAndWorktrees();
    sm.ingestProjectsAndWorkspaces(projects, workspaces, now);
    sm.ingestAgents([makeAgent({ id: 'session-1', name: 'Claude' })], now);

    // Simulate Orca daemon restarting
    const disconnected = sm.handleHostDisconnected('连接中断', now + 2000);
    expect(disconnected.agents[0]?.state).toBe('disconnected');
    expect(disconnected.sourceHealth.cli.status).toBe('unavailable');

    // Orca comes back with same session restored
    sm.handleHostRecovered(now + 5000);
    const recovered = sm.ingestAgents(
      [makeAgent({ id: 'session-1', name: 'Claude', state: 'working' })],
      now + 5000,
      { replaceMissing: true }
    );
    expect(recovered.agents).toHaveLength(1);
    expect(recovered.agents[0]?.state).toBe('working');
    expect(recovered.sourceHealth.cli.status).toBe('connected');
  });

  it('11. Demo 30 秒完整剧本回放：上线 -> 碰撞 -> 子代理与审批 -> 放行解决 -> 测试全绿 -> 循环', () => {
    const sm = new CollabStateMachine({ mode: 'demo' });
    const runner = new DemoScriptRunner(sm, { agentCount: 5, loop: true });
    let t = 1_700_000_000_000;

    runner.restart(t);
    const atStart = sm.getSnapshot(t);
    expect(atStart.agents.length).toBe(4);
    expect(atStart.conflicts.length).toBe(0);

    // t = 6s: file collision on src/auth/middleware.ts
    runner.tick(6, (t += 6000));
    const atCollision = sm.getSnapshot(t);
    expect(atCollision.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(atCollision.conflicts.some((c) => c.filePath === 'src/auth/middleware.ts')).toBe(true);

    // t = 10s: subagent spawned (5th agent!) + waiting/blocked gates raised
    runner.tick(4, (t += 4000));
    const atGate = sm.getSnapshot(t);
    expect(atGate.agents.length).toBe(5);
    expect(atGate.gates.length).toBeGreaterThanOrEqual(1);
    expect(atGate.handoffs.length).toBeGreaterThanOrEqual(1);

    // t = 19s: gates resolved + collision cleared
    runner.tick(9, (t += 9000));
    const atResolved = sm.getSnapshot(t);
    expect(atResolved.gates.length).toBe(0);
    expect(atResolved.conflicts.length).toBe(0);

    // t = 25s: all tests passed & agents done
    runner.tick(6, (t += 6000));
    const atGreen = sm.getSnapshot(t);
    expect(atGreen.workspaces.every((w) => w.testStatus === 'passed')).toBe(true);
    expect(atGreen.stats.doneCount).toBe(5);

    // t = 30s: loops cleanly back to 0s
    runner.tick(5, (t += 5000));
    const atLoop = sm.getSnapshot(t);
    expect(atLoop.agents.length).toBe(4);
    expect(atLoop.stats.workingCount).toBe(4);
  });

  it('12. Zod 宽容校验（.passthrough()）：缺失字段与未知上游新字段均不崩溃', () => {
    const wsParsed = HostWorkspaceSchema.safeParse({
      id: 'ws-future',
      brandNewUpstreamField: { nested: true },
      experimentalPriority: 99
    });
    expect(wsParsed.success).toBe(true);
    if (wsParsed.success) {
      expect(wsParsed.data.kind).toBe('worktree');
      expect(wsParsed.data.path).toBe('');
      expect((wsParsed.data as Record<string, unknown>).experimentalPriority).toBe(99);
    }

    const agentParsed = HostAgentRowSchema.safeParse({
      state: 'some_unknown_future_state',
      extraTelemetryToken: 'abc'
    });
    expect(agentParsed.success).toBe(true);
    if (agentParsed.success) {
      expect(agentParsed.data.state).toBe('disconnected');
    }

    // Malformed / partial CLI JSON degrades cleanly without throwing
    const cliPayload = parseOrcaWorktreePsPayload({
      result: {
        worktrees: [
          {
            worktreeId: 'wt-partial',
            unknownNestedField: [1, 2, 3],
            agents: [{ state: 'permission', futureField: 'yes' }]
          }
        ]
      }
    });
    expect(cliPayload.workspaces).toHaveLength(1);
    expect(cliPayload.agents).toHaveLength(1);
    expect(cliPayload.agents[0]?.state).toBe('blocked');
  });

  it('13. Should-fix 2: 断连 Agent 按容量上限与过期时间自动回收，避免长跑泄漏', () => {
    const sm = new CollabStateMachine({
      mode: 'watch',
      agentTimeoutMs: 5_000,
      disconnectedTtlMs: 60_000,
      maxDisconnectedAgents: 20
    });
    const base = 1_700_000_000_000;
    const batch: PresenceRecord[] = [];
    for (let i = 0; i < 100; i += 1) {
      batch.push(makeAgent({ id: `sess-${i}`, name: `Agent ${i}`, lastSeenAt: base + i * 10 }));
    }
    sm.ingestAgents(batch, base);

    // Timeout all 100 agents -> capped strictly at maxDisconnectedAgents (20)
    const swept = sm.sweepTimeouts(base + 10_000);
    expect(swept.agents.length).toBeLessThanOrEqual(20);
    expect(swept.cursors.length).toBeLessThanOrEqual(20);

    // After disconnectedTtlMs expires -> all disconnected records & cursors evicted
    const expired = sm.sweepTimeouts(base + 80_000);
    expect(expired.agents).toHaveLength(0);
    expect(expired.cursors).toHaveLength(0);
  });

  it('14. Should-fix 8: 10 Agent 演示在 t=24s 全量收尾，提前手动放行不重复记录审批', () => {
    const sm = new CollabStateMachine({ mode: 'demo' });
    const runner = new DemoScriptRunner(sm, { agentCount: 10, loop: false });
    let t = 1_700_000_000_000;

    runner.restart(t);
    runner.tick(12, (t += 12_000));
    expect(sm.getSnapshot(t).gates.length).toBeGreaterThanOrEqual(2);

    // Manually approve Agy early before t=19s
    sm.resolveGate('agent-agy', 'working', t + 500, '手动提前放行');
    const approvalsBefore19 = sm
      .getSnapshot(t + 500)
      .activities.filter((a) => a.message.includes('Agy 网关 审批已放行')).length;
    expect(approvalsBefore19).toBe(1);

    // Advance past t=19s -> no duplicate approval log for Agy
    runner.tick(8, (t += 8_000));
    const approvalsAfter19 = sm
      .getSnapshot(t)
      .activities.filter((a) => a.message.includes('Agy 网关 审批已放行')).length;
    expect(approvalsAfter19).toBe(1);

    // Advance to t=25s -> ALL 10 agents done & ALL 6 workspaces passed!
    runner.tick(5, (t += 5_000));
    const atDone = sm.getSnapshot(t);
    expect(atDone.workspaces).toHaveLength(6);
    expect(atDone.workspaces.every((w) => w.testStatus === 'passed')).toBe(true);
    expect(atDone.agents).toHaveLength(10);
    expect(atDone.stats.doneCount).toBe(10);
  });

  it('15. 回归 2: 嵌套 Worktree 最长路径前缀匹配与权威映射纠正错误别名', () => {
    const now = 1_700_000_000_000;
    const makeNestedProject = () => ({
      projects: [
        { id: 'proj-nested', name: 'repo', path: '/repo', hostId: 'local', kind: 'git' as const }
      ],
      workspaces: [
        {
          id: 'ws-main',
          projectId: 'proj-nested',
          projectName: 'repo',
          name: 'main',
          path: '/repo',
          branch: 'main',
          kind: 'worktree' as const,
          hostId: 'local',
          repoKey: '/repo/.git',
          isGitRepo: true,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown' as const,
          lastActivityAt: null
        },
        {
          id: 'ws-feature',
          projectId: 'proj-nested',
          projectName: 'repo',
          name: 'feature',
          path: '/repo/.worktrees/feature',
          branch: 'feat/nested',
          kind: 'worktree' as const,
          hostId: 'local',
          repoKey: '/repo/.git',
          isGitRepo: true,
          dirtyFiles: [],
          modules: [],
          testStatus: 'unknown' as const,
          lastActivityAt: null
        }
      ]
    });

    // 1. Both /repo and /repo/.worktrees/feature exist (parent listed FIRST):
    // editing a file inside /repo/.worktrees/feature MUST attribute to ws-feature, not ws-main!
    const sm = new CollabStateMachine({ mode: 'plugin' });
    const nested = makeNestedProject();
    sm.ingestProjectsAndWorkspaces(nested.projects, nested.workspaces, now);

    const afterChildEdit = sm.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'raw-wt-feature',
        terminalId: 'term-feature',
        tool: 'Edit',
        input: { file_path: '/repo/.worktrees/feature/src/auth/login.ts' }
      },
      now + 100
    );

    const featureAgent = afterChildEdit.agents.find((a) => a.terminalId === 'term-feature');
    const featureCursor = afterChildEdit.cursors.find((c) => c.agentId === featureAgent?.id);
    expect(featureAgent?.workspaceId).toBe('ws-feature');
    expect(featureCursor?.workspaceId).toBe('ws-feature');
    expect(featureCursor?.filePath).toBe('src/auth/login.ts');
    expect(sm.resolveWorkspaceId('raw-wt-feature')).toBe('ws-feature');

    // Sibling path with shared prefix (/repo/.worktrees/feature-other) must NOT match /repo/.worktrees/feature
    const afterSiblingEdit = sm.applyToolHook(
      'before',
      {
        agent: 'codex',
        workspaceId: 'raw-wt-other',
        terminalId: 'term-other',
        tool: 'Read',
        input: { file_path: '/repo/.worktrees/feature-other/src/index.ts' }
      },
      now + 200
    );
    const otherAgent = afterSiblingEdit.agents.find((a) => a.terminalId === 'term-other');
    expect(otherAgent?.workspaceId).toBe('ws-main');

    // 2. Stale inferred alias cached BEFORE nested worktree appeared MUST be corrected by:
    // (a) longest-prefix match once nested worktree appears, and
    // (b) authoritative workspace mapping (`registerWorkspaceAlias` / `ingestAgents`)
    const smHeal = new CollabStateMachine({ mode: 'plugin' });
    smHeal.ingestProjectsAndWorkspaces(nested.projects, [nested.workspaces[0]!], now);

    // Before ws-feature exists, raw-wt-sub heuristically falls back to ws-main
    smHeal.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'raw-wt-sub',
        terminalId: 'term-sub',
        tool: 'Edit',
        input: { file_path: '/repo/.worktrees/feature/src/early.ts' }
      },
      now + 300
    );
    expect(smHeal.resolveWorkspaceId('raw-wt-sub')).toBe('ws-main');

    // Now ws-feature is discovered and ingested
    smHeal.ingestProjectsAndWorkspaces(nested.projects, nested.workspaces, now + 400);

    // Next edit in nested worktree self-heals inferred alias & agent attribution to ws-feature
    const healedByPath = smHeal.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'raw-wt-sub',
        terminalId: 'term-sub',
        tool: 'Edit',
        input: { file_path: '/repo/.worktrees/feature/src/healed.ts' }
      },
      now + 500
    );
    const healedAgent = healedByPath.agents.find((a) => a.terminalId === 'term-sub');
    const healedCursor = healedByPath.cursors.find((c) => c.agentId === healedAgent?.id);
    expect(healedAgent?.workspaceId).toBe('ws-feature');
    expect(healedCursor?.workspaceId).toBe('ws-feature');
    expect(healedCursor?.filePath).toBe('src/healed.ts');
    expect(smHeal.resolveWorkspaceId('raw-wt-sub')).toBe('ws-feature');

    // Authoritative mapping (`registerWorkspaceAlias`) corrects any prior wrong alias even on relative file paths
    smHeal.registerWorkspaceAlias('raw-wt-auth', 'ws-main', { authoritative: false });
    expect(smHeal.resolveWorkspaceId('raw-wt-auth')).toBe('ws-main');
    smHeal.registerWorkspaceAlias('raw-wt-auth', 'ws-feature');
    expect(smHeal.resolveWorkspaceId('raw-wt-auth')).toBe('ws-feature');

    const afterAuthFix = smHeal.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'raw-wt-auth',
        terminalId: 'term-auth',
        tool: 'Edit',
        input: { file_path: 'src/relative.ts' }
      },
      now + 600
    );
    expect(afterAuthFix.agents.find((a) => a.terminalId === 'term-auth')?.workspaceId).toBe('ws-feature');

    // Authoritative `ingestAgents` workspace also corrects stale inferred alias instead of being clobbered back
    smHeal.registerWorkspaceAlias('raw-wt-poll', 'ws-main', { authoritative: false });
    smHeal.ingestAgents(
      [
        makeAgent({
          id: 'sess-poll',
          terminalId: 'term-poll',
          workspaceId: 'ws-feature',
          projectId: 'proj-nested'
        })
      ],
      now + 700
    );
    const afterPollHook = smHeal.applyToolHook(
      'before',
      {
        agent: 'claude',
        workspaceId: 'raw-wt-poll',
        terminalId: 'term-poll',
        tool: 'Edit',
        input: { file_path: 'src/poll-guarded.ts' }
      },
      now + 800
    );
    expect(afterPollHook.agents.find((a) => a.id === 'sess-poll')?.workspaceId).toBe('ws-feature');
    expect(smHeal.resolveWorkspaceId('raw-wt-poll')).toBe('ws-feature');
  });
});
