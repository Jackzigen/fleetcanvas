import type {
  ActivityEvent,
  CollabSnapshot,
  CursorState,
  DecisionGate,
  FileConflict,
  HandoffPulse,
  PresenceRecord,
  WorkspaceNodeData
} from '../types';

export interface LocalDemoState {
  elapsedSec: number;
  durationSec: number;
  paused: boolean;
  agentCount: 5 | 10;
  approvedIds: Set<string>;
}

const REPO_KEY = '/virtual/acme-platform/.git';

/**
 * Pure browser-side 30-second Demo Engine for static deployments (`?demo=1`)
 * and zero-backend offline previews. Mirrors Bridge's DemoScriptRunner phase-for-phase.
 */
export function buildLocalDemoSnapshot(state: LocalDemoState, now = Date.now()): CollabSnapshot {
  const t = state.elapsedSec;
  const approvedAgy = state.approvedIds.has('agent-agy') || t >= 19;
  const approvedCodex = state.approvedIds.has('agent-codex') || t >= 19;
  const hasCollisionPhase = t >= 6 && t < 19 && !approvedCodex;
  const hasSubagent = t >= 10;
  const testsRunning = t >= 15 && t < 24;
  const testsPassed = t >= 24;

  const authFiles = [
    { filePath: 'src/auth/jwt-session.ts', statusCode: ' M', added: 38, removed: 12, staged: false, untracked: false },
    ...(t >= 3
      ? [{ filePath: 'src/auth/middleware.ts', statusCode: ' M', added: 42, removed: 8, staged: false, untracked: false }]
      : [])
  ];

  const billingFiles = [
    { filePath: 'src/billing/stripe-hook.ts', statusCode: ' M', added: t >= 6 ? 61 : 54, removed: 6, staged: false, untracked: false },
    ...(hasCollisionPhase
      ? [{ filePath: 'src/auth/middleware.ts', statusCode: ' M', added: 19, removed: 5, staged: false, untracked: false }]
      : t >= 19 || approvedCodex
        ? [{ filePath: 'src/billing/auth-adapter.ts', statusCode: ' A', added: 27, removed: 0, staged: true, untracked: false }]
        : [])
  ];

  const workspaces: WorkspaceNodeData[] = [
    {
      id: 'wt-auth',
      projectId: 'proj-acme',
      projectName: 'acme-platform',
      name: '认证鉴权 Worktree',
      path: '/workspace/acme-platform/.worktrees/feat-auth-jwt',
      branch: 'feat/auth-jwt',
      kind: 'worktree',
      hostId: 'local',
      repoKey: REPO_KEY,
      isGitRepo: true,
      dirtyFiles: authFiles,
      modules: ['src/auth'],
      testStatus: testsPassed ? 'passed' : 'unknown',
      lastActivityAt: now
    },
    {
      id: 'wt-billing',
      projectId: 'proj-acme',
      projectName: 'acme-platform',
      name: '账单 Webhook Worktree',
      path: '/workspace/acme-platform/.worktrees/feat-billing-webhook',
      branch: 'feat/billing-webhook',
      kind: 'worktree',
      hostId: 'local',
      repoKey: REPO_KEY,
      isGitRepo: true,
      dirtyFiles: billingFiles,
      modules: hasCollisionPhase ? ['src/billing', 'src/auth'] : ['src/billing'],
      testStatus: testsPassed ? 'passed' : 'unknown',
      lastActivityAt: now
    },
    {
      id: 'wt-ratelimit',
      projectId: 'proj-acme',
      projectName: 'acme-platform',
      name: '网关限流 Worktree',
      path: '/workspace/acme-platform/.worktrees/fix-rate-limit',
      branch: 'fix/rate-limit',
      kind: 'worktree',
      hostId: 'local',
      repoKey: REPO_KEY,
      isGitRepo: true,
      dirtyFiles: [
        { filePath: 'src/middleware/token-bucket.ts', statusCode: ' M', added: 29, removed: 14, staged: false, untracked: false }
      ],
      modules: ['src/middleware'],
      testStatus: testsPassed ? 'passed' : 'unknown',
      lastActivityAt: now
    },
    {
      id: 'wt-e2e',
      projectId: 'proj-acme',
      projectName: 'acme-platform',
      name: '回归测试 Worktree',
      path: '/workspace/acme-platform/.worktrees/chore-e2e-suite',
      branch: 'chore/e2e-suite',
      kind: 'worktree',
      hostId: 'local',
      repoKey: REPO_KEY,
      isGitRepo: true,
      dirtyFiles: [
        { filePath: 'tests/e2e/auth-billing.spec.ts', statusCode: ' M', added: 18, removed: 2, staged: false, untracked: false }
      ],
      modules: ['tests/e2e'],
      testStatus: testsPassed ? 'passed' : testsRunning ? 'running' : 'unknown',
      lastActivityAt: now
    }
  ];

  const agyState = testsPassed ? 'done' : t >= 10 && !approvedAgy ? 'waiting' : 'working';
  const codexState = testsPassed ? 'done' : t >= 10 && !approvedCodex ? 'blocked' : 'working';

  const agents: PresenceRecord[] = [
    {
      id: 'agent-claude',
      name: 'Claude 架构师',
      agentKind: 'claude',
      modelBadge: 'Claude',
      color: '#2563EB',
      avatarLabel: 'CL',
      state: testsPassed ? 'done' : 'working',
      workspaceId: 'wt-auth',
      projectId: 'proj-acme',
      terminalId: 'term-auth-1',
      paneKey: 'pane-auth-1',
      parentAgentId: null,
      taskTitle: '重构 JWT 会话刷新与鉴权中间件',
      stateStartedAt: now - Math.round(t * 1000),
      lastSeenAt: now,
      testStatus: testsPassed ? 'passed' : 'unknown'
    },
    {
      id: 'agent-codex',
      name: 'Codex 支付',
      agentKind: 'codex',
      modelBadge: 'Codex',
      color: '#7C3AED',
      avatarLabel: 'CX',
      state: codexState,
      workspaceId: 'wt-billing',
      projectId: 'proj-acme',
      terminalId: 'term-billing-1',
      paneKey: 'pane-billing-1',
      parentAgentId: null,
      taskTitle: '接入订阅 Webhook 验签与幂等队列',
      stateStartedAt: now - Math.max(1000, Math.round((t - 10) * 1000)),
      lastSeenAt: now,
      testStatus: testsPassed ? 'passed' : 'unknown'
    },
    {
      id: 'agent-agy',
      name: 'Agy 网关',
      agentKind: 'antigravity',
      modelBadge: 'Agy',
      color: '#059669',
      avatarLabel: 'AG',
      state: agyState,
      workspaceId: 'wt-ratelimit',
      projectId: 'proj-acme',
      terminalId: 'term-rate-1',
      paneKey: 'pane-rate-1',
      parentAgentId: null,
      taskTitle: '修复令牌桶并发竞态并补齐压测',
      stateStartedAt: now - Math.max(1000, Math.round((t - 10) * 1000)),
      lastSeenAt: now,
      testStatus: testsPassed ? 'passed' : 'unknown'
    },
    {
      id: 'agent-gemini',
      name: 'Gemini 测试官',
      agentKind: 'gemini',
      modelBadge: 'Gemini',
      color: '#DB2777',
      avatarLabel: 'GM',
      state: testsPassed ? 'done' : 'working',
      workspaceId: 'wt-e2e',
      projectId: 'proj-acme',
      terminalId: 'term-e2e-1',
      paneKey: 'pane-e2e-1',
      parentAgentId: null,
      taskTitle: '编排全链路认证与计费回归用例',
      stateStartedAt: now - Math.round(t * 1000),
      lastSeenAt: now,
      testStatus: testsPassed ? 'passed' : testsRunning ? 'running' : 'unknown'
    }
  ];

  const cursors: CursorState[] = [
    {
      agentId: 'agent-claude',
      workspaceId: 'wt-auth',
      modulePath: 'src/auth',
      filePath: t >= 3 ? 'src/auth/middleware.ts' : 'src/auth/jwt-session.ts',
      lineDelta: t >= 3 ? { added: 42, removed: 8 } : { added: 38, removed: 12 },
      actionLabel: testsPassed
        ? '本轮任务已完成'
        : t >= 3
          ? '正在改 middleware.ts (+42 -8)'
          : '正在改 jwt-session.ts (+38 -12)',
      toolName: 'Edit',
      updatedAt: now
    },
    {
      agentId: 'agent-codex',
      workspaceId: 'wt-billing',
      modulePath: hasCollisionPhase ? 'src/auth' : 'src/billing',
      filePath: hasCollisionPhase
        ? 'src/auth/middleware.ts'
        : approvedCodex
          ? 'src/billing/auth-adapter.ts'
          : 'src/billing/stripe-hook.ts',
      lineDelta: hasCollisionPhase
        ? { added: 19, removed: 5 }
        : approvedCodex
          ? { added: 27, removed: 0 }
          : { added: 54, removed: 6 },
      actionLabel: testsPassed
        ? '本轮任务已完成'
        : codexState === 'blocked'
          ? '发现撞车：等待拍板合并顺序'
          : hasCollisionPhase
            ? '正在改 middleware.ts (+19 -5)'
            : approvedCodex
              ? '正在改 auth-adapter.ts (+27 -0)'
              : '正在改 stripe-hook.ts (+54 -6)',
      toolName: 'Edit',
      updatedAt: now
    },
    {
      agentId: 'agent-agy',
      workspaceId: 'wt-ratelimit',
      modulePath: 'src/middleware',
      filePath: 'src/middleware/token-bucket.ts',
      lineDelta: { added: 29, removed: 14 },
      actionLabel: testsPassed
        ? '本轮任务已完成'
        : agyState === 'waiting'
          ? '举手：等你批准执行限流迁移命令'
          : approvedAgy && t >= 10
            ? '审批已放行：执行限流压测中'
            : '正在改 token-bucket.ts (+29 -14)',
      toolName: 'Edit',
      updatedAt: now
    },
    {
      agentId: 'agent-gemini',
      workspaceId: 'wt-e2e',
      modulePath: 'tests/e2e',
      filePath: 'tests/e2e/auth-billing.spec.ts',
      lineDelta: { added: 18, removed: 2 },
      actionLabel: testsPassed
        ? '全量回归 48/48 测试通过'
        : testsRunning
          ? '正在运行单元测试...'
          : '正在查阅 auth-billing.spec.ts',
      toolName: testsRunning ? 'vitest' : 'Read',
      updatedAt: now
    }
  ];

  const handoffs: HandoffPulse[] = [];
  if (hasSubagent) {
    agents.push({
      id: 'agent-sub-guard',
      name: 'Subagent 守卫',
      agentKind: 'subagent',
      modelBadge: '子代理',
      color: '#EA580C',
      avatarLabel: 'SG',
      state: testsPassed ? 'done' : 'working',
      workspaceId: 'wt-auth',
      projectId: 'proj-acme',
      terminalId: 'term-rate-1',
      paneKey: 'pane-rate-1',
      parentAgentId: 'agent-agy',
      taskTitle: '审计 middleware.ts 鉴权冲突影响面',
      stateStartedAt: now - Math.round((t - 10) * 1000),
      lastSeenAt: now,
      testStatus: testsPassed ? 'passed' : 'unknown'
    });
    cursors.push({
      agentId: 'agent-sub-guard',
      workspaceId: 'wt-auth',
      modulePath: 'src/auth',
      filePath: 'src/auth/middleware.ts',
      lineDelta: null,
      actionLabel: testsPassed ? '冲突审计已收口' : '子任务：审计 middleware.ts 影响面',
      toolName: 'Read',
      updatedAt: now
    });
    if (t < 18) {
      handoffs.push({
        id: 'handoff-demo-1',
        fromAgentId: 'agent-agy',
        toAgentId: 'agent-sub-guard',
        label: '派单：冲突影响审计',
        createdAt: now
      });
    }
  }

  const conflicts: FileConflict[] = [];
  if (hasCollisionPhase) {
    conflicts.push({
      id: `${REPO_KEY}::src/auth/middleware.ts`,
      repoKey: REPO_KEY,
      filePath: 'src/auth/middleware.ts',
      severity: 'critical',
      participants: [
        {
          agentId: 'agent-claude',
          agentName: 'Claude 架构师',
          workspaceId: 'wt-auth',
          workspaceName: '认证鉴权 Worktree',
          branch: 'feat/auth-jwt'
        },
        {
          agentId: 'agent-codex',
          agentName: 'Codex 支付',
          workspaceId: 'wt-billing',
          workspaceName: '账单 Webhook Worktree',
          branch: 'feat/billing-webhook'
        }
      ],
      detectedAt: now - Math.max(0, Math.round((t - 6) * 1000)),
      lastSeenAt: now
    });
  }

  if (state.agentCount === 10) {
    workspaces.push(
      {
        id: 'wt-search',
        projectId: 'proj-acme',
        projectName: 'acme-platform',
        name: '全文检索 Worktree',
        path: '/workspace/acme-platform/.worktrees/feat-search-index',
        branch: 'feat/search-index',
        kind: 'worktree',
        hostId: 'local',
        repoKey: REPO_KEY,
        isGitRepo: true,
        dirtyFiles: [
          { filePath: 'src/search/indexer.ts', statusCode: ' M', added: 47, removed: 9, staged: false, untracked: false },
          ...(hasCollisionPhase
            ? [{ filePath: 'src/middleware/token-bucket.ts', statusCode: ' M', added: 11, removed: 3, staged: false, untracked: false }]
            : [])
        ],
        modules: ['src/search'],
        testStatus: testsPassed ? 'passed' : 'unknown',
        lastActivityAt: now
      },
      {
        id: 'wt-ui',
        projectId: 'proj-acme',
        projectName: 'acme-platform',
        name: '控制台界面 Worktree',
        path: '/workspace/acme-platform/.worktrees/feat-console-ui',
        branch: 'feat/console-ui',
        kind: 'worktree',
        hostId: 'local',
        repoKey: REPO_KEY,
        isGitRepo: true,
        dirtyFiles: [
          { filePath: 'src/ui/BillingCard.tsx', statusCode: ' M', added: 73, removed: 12, staged: false, untracked: false },
          ...(hasCollisionPhase
            ? [{ filePath: 'src/billing/stripe-hook.ts', statusCode: ' M', added: 8, removed: 2, staged: false, untracked: false }]
            : [])
        ],
        modules: ['src/ui'],
        testStatus: testsPassed ? 'passed' : 'unknown',
        lastActivityAt: now
      }
    );

    const extras: Array<[string, string, string, string, string, string]> = [
      ['agent-cursor', 'Cursor 检索', 'Cursor', '#0891B2', 'wt-search', 'src/search/indexer.ts'],
      ['agent-hermes', 'Hermes 界面', 'Hermes', '#4F46E5', 'wt-ui', 'src/ui/BillingCard.tsx'],
      ['agent-opencode', 'OpenCode 审计', 'OpenCode', '#0D9488', 'wt-auth', 'src/auth/jwt-session.ts'],
      ['agent-copilot', 'Copilot 文档', 'Copilot', '#D97706', 'wt-billing', 'src/billing/stripe-hook.ts'],
      ['agent-kimi', 'Kimi 压测', 'Kimi', '#BE123C', 'wt-ratelimit', 'src/middleware/token-bucket.ts']
    ];
    for (const [id, name, badge, color, wsId, filePath] of extras) {
      agents.push({
        id,
        name,
        agentKind: badge.toLowerCase(),
        modelBadge: badge,
        color,
        avatarLabel: name.slice(0, 2).toUpperCase(),
        state: testsPassed ? 'done' : 'working',
        workspaceId: wsId,
        projectId: 'proj-acme',
        terminalId: `term-${id}`,
        paneKey: `pane-${id}`,
        parentAgentId: null,
        taskTitle: `并发协作开发 ${filePath}`,
        stateStartedAt: now - Math.round(t * 1000),
        lastSeenAt: now,
        testStatus: testsPassed ? 'passed' : 'unknown'
      });
      cursors.push({
        agentId: id,
        workspaceId: wsId,
        modulePath: filePath.split('/').slice(0, 2).join('/'),
        filePath,
        lineDelta: { added: 16, removed: 3 },
        actionLabel: testsPassed ? '本轮任务已完成' : `正在改 ${filePath.split('/').pop()}`,
        toolName: 'Edit',
        updatedAt: now
      });
    }

    if (hasCollisionPhase) {
      conflicts.push(
        {
          id: `${REPO_KEY}::src/middleware/token-bucket.ts`,
          repoKey: REPO_KEY,
          filePath: 'src/middleware/token-bucket.ts',
          severity: 'critical',
          participants: [
            { agentId: 'agent-agy', agentName: 'Agy 网关', workspaceId: 'wt-ratelimit', workspaceName: '网关限流 Worktree', branch: 'fix/rate-limit' },
            { agentId: 'agent-cursor', agentName: 'Cursor 检索', workspaceId: 'wt-search', workspaceName: '全文检索 Worktree', branch: 'feat/search-index' }
          ],
          detectedAt: now - 2000,
          lastSeenAt: now
        },
        {
          id: `${REPO_KEY}::src/billing/stripe-hook.ts`,
          repoKey: REPO_KEY,
          filePath: 'src/billing/stripe-hook.ts',
          severity: 'critical',
          participants: [
            { agentId: 'agent-codex', agentName: 'Codex 支付', workspaceId: 'wt-billing', workspaceName: '账单 Webhook Worktree', branch: 'feat/billing-webhook' },
            { agentId: 'agent-hermes', agentName: 'Hermes 界面', workspaceId: 'wt-ui', workspaceName: '控制台界面 Worktree', branch: 'feat/console-ui' }
          ],
          detectedAt: now - 2000,
          lastSeenAt: now
        }
      );
    }
  }

  const gates: DecisionGate[] = [];
  if (agyState === 'waiting') {
    gates.push({
      id: 'gate:agent-agy',
      agentId: 'agent-agy',
      agentName: 'Agy 网关',
      agentColor: '#059669',
      modelBadge: 'Agy',
      workspaceId: 'wt-ratelimit',
      workspaceName: '网关限流 Worktree',
      branch: 'fix/rate-limit',
      terminalId: 'term-rate-1',
      state: 'waiting',
      reason: '举手：请求批准执行 Redis 限流规则迁移脚本',
      waitingSince: now - Math.max(1000, Math.round((t - 10) * 1000)),
      actionHint: '点击放行或跳回终端'
    });
  }
  if (codexState === 'blocked') {
    gates.push({
      id: 'gate:agent-codex',
      agentId: 'agent-codex',
      agentName: 'Codex 支付',
      agentColor: '#7C3AED',
      modelBadge: 'Codex',
      workspaceId: 'wt-billing',
      workspaceName: '账单 Webhook Worktree',
      branch: 'feat/billing-webhook',
      terminalId: 'term-billing-1',
      state: 'blocked',
      reason: '与 feat/auth-jwt 撞车 middleware.ts，等待拍板合并顺序',
      waitingSince: now - Math.max(1000, Math.round((t - 10) * 1000)),
      actionHint: '点击放行或跳回终端'
    });
  }

  const activities: ActivityEvent[] = [];
  if (testsPassed) {
    activities.push({
      id: 'd-6',
      timestamp: now,
      kind: 'test',
      message: `${workspaces.length} 个 Worktree 单元测试全部绿灯通过`
    });
  }
  if (t >= 19 || approvedAgy || approvedCodex) {
    activities.push({ id: 'd-5', timestamp: now - 2000, kind: 'gate', message: '审批已放行，Codex 改用 auth-adapter 解除文件碰撞' });
  }
  if (t >= 10) {
    activities.push({ id: 'd-4', timestamp: now - 5000, kind: 'agent', message: 'Agy 网关派生 Subagent 守卫审计鉴权冲突影响面' });
  }
  if (t >= 6) {
    activities.push({ id: 'd-3', timestamp: now - 8000, kind: 'conflict', message: '文件撞车告警：Claude 架构师 与 Codex 支付 同时修改 src/auth/middleware.ts' });
  }
  if (t >= 3) {
    activities.push({ id: 'd-2', timestamp: now - 11000, kind: 'file', message: 'Claude 架构师 正在改 middleware.ts (+42 -8)' });
  }
  activities.push({ id: 'd-1', timestamp: now - 14000, kind: 'system', message: 'FleetCanvas 30 秒协作演示剧本已启动' });

  const stats = {
    totalAgents: agents.length,
    workingCount: agents.filter((a) => a.state === 'working').length,
    waitingCount: agents.filter((a) => a.state === 'waiting').length,
    blockedCount: agents.filter((a) => a.state === 'blocked').length,
    doneCount: agents.filter((a) => a.state === 'done').length,
    disconnectedCount: 0,
    conflictCount: conflicts.length,
    dirtyFileCount: workspaces.reduce((sum, w) => sum + w.dirtyFiles.length, 0)
  };

  return {
    version: Math.floor(t * 2) + 1,
    timestamp: now,
    mode: 'demo',
    sourceHealth: {
      hostApi: { status: 'connected', lastSuccessAt: now, lastError: null },
      cli: { status: 'connected', lastSuccessAt: now, lastError: null },
      gitScan: { status: 'connected', lastSuccessAt: now, lastError: null }
    },
    projects: [
      {
        id: 'proj-acme',
        name: 'acme-platform',
        path: '/workspace/acme-platform',
        hostId: 'local',
        kind: 'git'
      }
    ],
    workspaces,
    agents,
    cursors,
    conflicts,
    gates,
    handoffs,
    activities,
    stats
  };
}
