import type { CollabStateMachine } from '../state/collab-state-machine.js';
import type { GitWorkspaceScanResult } from '../adapters/git-scan.js';
import type { PresenceRecord, ProjectGroup, WorkspaceNode } from '../types.js';

export interface DemoScriptOptions {
  agentCount?: 5 | 10;
  tickMs?: number;
  loop?: boolean;
}

export interface DemoStep {
  atSec: number;
  label: string;
  run: (sm: CollabStateMachine, now: number) => void;
}

const DEMO_REPO_KEY = '/virtual/acme-platform/.git';

function buildBaseProjectsAndWorkspaces(agentCount: 5 | 10): {
  projects: ProjectGroup[];
  workspaces: WorkspaceNode[];
} {
  const projects: ProjectGroup[] = [
    {
      id: 'proj-acme',
      name: 'acme-platform',
      path: '/workspace/acme-platform',
      hostId: 'local',
      kind: 'git'
    }
  ];

  const workspaces: WorkspaceNode[] = [
    {
      id: 'wt-auth',
      projectId: 'proj-acme',
      projectName: 'acme-platform',
      name: '认证鉴权 Worktree',
      path: '/workspace/acme-platform/.worktrees/feat-auth-jwt',
      branch: 'feat/auth-jwt',
      kind: 'worktree',
      hostId: 'local',
      repoKey: DEMO_REPO_KEY,
      isGitRepo: true,
      dirtyFiles: [],
      modules: ['src/auth'],
      testStatus: 'unknown',
      lastActivityAt: null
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
      repoKey: DEMO_REPO_KEY,
      isGitRepo: true,
      dirtyFiles: [],
      modules: ['src/billing'],
      testStatus: 'unknown',
      lastActivityAt: null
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
      repoKey: DEMO_REPO_KEY,
      isGitRepo: true,
      dirtyFiles: [],
      modules: ['src/middleware'],
      testStatus: 'unknown',
      lastActivityAt: null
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
      repoKey: DEMO_REPO_KEY,
      isGitRepo: true,
      dirtyFiles: [],
      modules: ['tests/e2e'],
      testStatus: 'unknown',
      lastActivityAt: null
    }
  ];

  if (agentCount === 10) {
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
        repoKey: DEMO_REPO_KEY,
        isGitRepo: true,
        dirtyFiles: [],
        modules: ['src/search'],
        testStatus: 'unknown',
        lastActivityAt: null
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
        repoKey: DEMO_REPO_KEY,
        isGitRepo: true,
        dirtyFiles: [],
        modules: ['src/ui'],
        testStatus: 'unknown',
        lastActivityAt: null
      }
    );
  }

  return { projects, workspaces };
}

function makeGitScan(
  workspaceId: string,
  branch: string,
  files: Array<{ filePath: string; added: number; removed: number }>,
  now: number
): GitWorkspaceScanResult {
  const modules = Array.from(
    new Set(
      files.map((f) => {
        const parts = f.filePath.split('/');
        return parts.length >= 2 ? `${parts[0]}/${parts[1]}` : '.';
      })
    )
  );
  return {
    workspaceId,
    workspacePath: `/workspace/acme-platform/.worktrees/${branch.replace('/', '-')}`,
    status: 'ok',
    isGitRepo: true,
    repoKey: DEMO_REPO_KEY,
    worktreeKey: `/workspace/acme-platform/.worktrees/${branch.replace('/', '-')}`,
    branch,
    dirtyFiles: files.map((f) => ({
      filePath: f.filePath,
      statusCode: ' M',
      added: f.added,
      removed: f.removed,
      staged: false,
      untracked: false
    })),
    modules,
    scannedAt: now
  };
}

/**
 * Builds the 30-second high-density Demo scenario:
 * - t=0s: 4 lead agents (9 in 10-agent mode) come online across worktrees and start parallel editing
 * - t=3s: Claude enters `src/auth/middleware.ts`
 * - t=6s: Codex crosses into `src/auth/middleware.ts` -> REAL FILE COLLISION RED ARC (3 collisions in 10-agent mode)
 * - t=10s: Antigravity spawns Subagent-Guard (5th / 10th agent + handoff arc) and raises approval hand ("待我拍板")
 * - t=15s: Gemini runs full E2E regression suite
 * - t=19s: Gates approved (idempotent if already approved manually) -> Codex resolves conflict on `middleware.ts`
 * - t=24s: All worktrees turn GREEN ("测试全绿") and all 5 (or 10) agents wrap up cleanly
 * - t=30s: Smooth cycle restart
 */
export function buildDemoTimeline(agentCount: 5 | 10 = 5): DemoStep[] {
  return [
    {
      atSec: 0,
      label: '5 位 AI 同事并行上线',
      run: (sm, now) => {
        sm.reset(now);
        const { projects, workspaces } = buildBaseProjectsAndWorkspaces(agentCount);
        sm.ingestProjectsAndWorkspaces(projects, workspaces, now);

        const initialAgents: PresenceRecord[] = [
          {
            id: 'agent-claude',
            name: 'Claude 架构师',
            agentKind: 'claude',
            modelBadge: 'Claude',
            color: '#2563EB',
            avatarLabel: 'CL',
            state: 'working',
            workspaceId: 'wt-auth',
            projectId: 'proj-acme',
            terminalId: 'term-auth-1',
            paneKey: 'pane-auth-1',
            parentAgentId: null,
            taskTitle: '重构 JWT 会话刷新与鉴权中间件',
            stateStartedAt: now,
            lastSeenAt: now,
            testStatus: 'unknown'
          },
          {
            id: 'agent-codex',
            name: 'Codex 支付',
            agentKind: 'codex',
            modelBadge: 'Codex',
            color: '#7C3AED',
            avatarLabel: 'CX',
            state: 'working',
            workspaceId: 'wt-billing',
            projectId: 'proj-acme',
            terminalId: 'term-billing-1',
            paneKey: 'pane-billing-1',
            parentAgentId: null,
            taskTitle: '接入订阅 Webhook 验签与幂等队列',
            stateStartedAt: now,
            lastSeenAt: now,
            testStatus: 'unknown'
          },
          {
            id: 'agent-agy',
            name: 'Agy 网关',
            agentKind: 'antigravity',
            modelBadge: 'Agy',
            color: '#059669',
            avatarLabel: 'AG',
            state: 'working',
            workspaceId: 'wt-ratelimit',
            projectId: 'proj-acme',
            terminalId: 'term-rate-1',
            paneKey: 'pane-rate-1',
            parentAgentId: null,
            taskTitle: '修复令牌桶并发竞态并补齐压测',
            stateStartedAt: now,
            lastSeenAt: now,
            testStatus: 'unknown'
          },
          {
            id: 'agent-gemini',
            name: 'Gemini 测试官',
            agentKind: 'gemini',
            modelBadge: 'Gemini',
            color: '#DB2777',
            avatarLabel: 'GM',
            state: 'working',
            workspaceId: 'wt-e2e',
            projectId: 'proj-acme',
            terminalId: 'term-e2e-1',
            paneKey: 'pane-e2e-1',
            parentAgentId: null,
            taskTitle: '编排全链路认证与计费回归用例',
            stateStartedAt: now,
            lastSeenAt: now,
            testStatus: 'running'
          }
        ];

        if (agentCount === 10) {
          const extras: Array<[string, string, string, string, string, string]> = [
            ['agent-cursor', 'Cursor 检索', 'cursor', '#0891B2', 'wt-search', '优化倒排索引分片'],
            ['agent-hermes', 'Hermes 界面', 'hermes', '#4F46E5', 'wt-ui', '升级仪表盘状态卡片'],
            ['agent-opencode', 'OpenCode 审计', 'opencode', '#0D9488', 'wt-auth', '排查 Cookie 安全属性'],
            ['agent-copilot', 'Copilot 文档', 'copilot', '#D97706', 'wt-billing', '补齐对账单导出单测'],
            ['agent-kimi', 'Kimi 压测', 'kimi', '#BE123C', 'wt-ratelimit', '模拟千并发突发流量']
          ];
          for (const [id, name, kind, color, wsId, taskTitle] of extras) {
            initialAgents.push({
              id,
              name,
              agentKind: kind,
              modelBadge: kind.slice(0, 8),
              color,
              avatarLabel: name.slice(0, 2).toUpperCase(),
              state: 'working',
              workspaceId: wsId,
              projectId: 'proj-acme',
              terminalId: `term-${id}`,
              paneKey: `pane-${id}`,
              parentAgentId: null,
              taskTitle,
              stateStartedAt: now,
              lastSeenAt: now,
              testStatus: 'unknown'
            });
          }
        }

        sm.ingestAgents(initialAgents, now);
        sm.setAdapterHealth('hostApi', 'connected', now);
        sm.setAdapterHealth('cli', 'connected', now);

        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-claude',
            agent: 'claude',
            workspaceId: 'wt-auth',
            terminalId: 'term-auth-1',
            tool: 'Edit',
            input: { file_path: 'src/auth/jwt-session.ts' },
            lineDelta: { added: 38, removed: 12 }
          },
          now
        );
        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-codex',
            agent: 'codex',
            workspaceId: 'wt-billing',
            terminalId: 'term-billing-1',
            tool: 'Edit',
            input: { file_path: 'src/billing/stripe-hook.ts' },
            lineDelta: { added: 54, removed: 6 }
          },
          now
        );
        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-agy',
            agent: 'antigravity',
            workspaceId: 'wt-ratelimit',
            terminalId: 'term-rate-1',
            tool: 'Edit',
            input: { file_path: 'src/middleware/token-bucket.ts' },
            lineDelta: { added: 29, removed: 14 }
          },
          now
        );
        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-gemini',
            agent: 'gemini',
            workspaceId: 'wt-e2e',
            terminalId: 'term-e2e-1',
            tool: 'Read',
            input: { file_path: 'tests/e2e/auth-billing.spec.ts' }
          },
          now
        );

        const initialScans: GitWorkspaceScanResult[] = [
          makeGitScan('wt-auth', 'feat/auth-jwt', [{ filePath: 'src/auth/jwt-session.ts', added: 38, removed: 12 }], now),
          makeGitScan('wt-billing', 'feat/billing-webhook', [{ filePath: 'src/billing/stripe-hook.ts', added: 54, removed: 6 }], now),
          makeGitScan('wt-ratelimit', 'fix/rate-limit', [{ filePath: 'src/middleware/token-bucket.ts', added: 29, removed: 14 }], now),
          makeGitScan('wt-e2e', 'chore/e2e-suite', [{ filePath: 'tests/e2e/auth-billing.spec.ts', added: 18, removed: 2 }], now)
        ];

        if (agentCount === 10) {
          const extraToolHooks: Array<[string, string, string, string]> = [
            ['agent-cursor', 'cursor', 'wt-search', 'src/search/indexer.ts'],
            ['agent-hermes', 'hermes', 'wt-ui', 'src/ui/BillingCard.tsx'],
            ['agent-opencode', 'opencode', 'wt-auth', 'src/auth/jwt-session.ts'],
            ['agent-copilot', 'copilot', 'wt-billing', 'src/billing/stripe-hook.ts'],
            ['agent-kimi', 'kimi', 'wt-ratelimit', 'src/middleware/token-bucket.ts']
          ];
          for (const [agentId, agentKind, workspaceId, filePath] of extraToolHooks) {
            sm.applyToolHook(
              'before',
              {
                agentId,
                agent: agentKind,
                workspaceId,
                terminalId: `term-${agentId}`,
                tool: 'Edit',
                input: { file_path: filePath },
                lineDelta: { added: 16, removed: 3 }
              },
              now
            );
          }
          initialScans.push(
            makeGitScan('wt-search', 'feat/search-index', [{ filePath: 'src/search/indexer.ts', added: 47, removed: 9 }], now),
            makeGitScan('wt-ui', 'feat/console-ui', [{ filePath: 'src/ui/BillingCard.tsx', added: 73, removed: 12 }], now)
          );
        }

        sm.applyGitScan(initialScans, now);
      }
    },
    {
      atSec: 3,
      label: 'Claude 切入核心鉴权中间件',
      run: (sm, now) => {
        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-claude',
            agent: 'claude',
            workspaceId: 'wt-auth',
            terminalId: 'term-auth-1',
            tool: 'Edit',
            input: { file_path: 'src/auth/middleware.ts' },
            lineDelta: { added: 42, removed: 8 }
          },
          now
        );
        sm.applyGitScan(
          [
            makeGitScan(
              'wt-auth',
              'feat/auth-jwt',
              [
                { filePath: 'src/auth/jwt-session.ts', added: 38, removed: 12 },
                { filePath: 'src/auth/middleware.ts', added: 42, removed: 8 }
              ],
              now
            )
          ],
          now
        );
      }
    },
    {
      atSec: 6,
      label: '触发跨 Worktree 文件碰撞红警',
      run: (sm, now) => {
        // Codex modifies the exact same `src/auth/middleware.ts` in its own worktree -> COLLISION!
        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-codex',
            agent: 'codex',
            workspaceId: 'wt-billing',
            terminalId: 'term-billing-1',
            tool: 'Edit',
            input: { file_path: 'src/auth/middleware.ts' },
            lineDelta: { added: 19, removed: 5 }
          },
          now
        );

        const scans: GitWorkspaceScanResult[] = [
          makeGitScan(
            'wt-billing',
            'feat/billing-webhook',
            [
              { filePath: 'src/billing/stripe-hook.ts', added: 61, removed: 6 },
              { filePath: 'src/auth/middleware.ts', added: 19, removed: 5 }
            ],
            now
          )
        ];

        if (agentCount === 10) {
          sm.applyToolHook(
            'before',
            {
              agentId: 'agent-cursor',
              agent: 'cursor',
              workspaceId: 'wt-search',
              terminalId: 'term-agent-cursor',
              tool: 'Edit',
              input: { file_path: 'src/middleware/token-bucket.ts' },
              lineDelta: { added: 11, removed: 3 }
            },
            now
          );
          sm.applyToolHook(
            'before',
            {
              agentId: 'agent-hermes',
              agent: 'hermes',
              workspaceId: 'wt-ui',
              terminalId: 'term-agent-hermes',
              tool: 'Edit',
              input: { file_path: 'src/billing/stripe-hook.ts' },
              lineDelta: { added: 8, removed: 2 }
            },
            now
          );
          scans.push(
            makeGitScan(
              'wt-search',
              'feat/search-index',
              [
                { filePath: 'src/search/indexer.ts', added: 47, removed: 9 },
                { filePath: 'src/middleware/token-bucket.ts', added: 11, removed: 3 }
              ],
              now
            ),
            makeGitScan(
              'wt-ui',
              'feat/console-ui',
              [
                { filePath: 'src/ui/BillingCard.tsx', added: 73, removed: 12 },
                { filePath: 'src/billing/stripe-hook.ts', added: 8, removed: 2 }
              ],
              now
            )
          );
        }

        sm.applyGitScan(scans, now);
      }
    },
    {
      atSec: 10,
      label: '派生子代理并举手等待审批',
      run: (sm, now) => {
        sm.applySubagentSpawn(
          {
            id: 'agent-sub-guard',
            name: 'Subagent 守卫',
            parentAgentId: 'agent-agy',
            workspaceId: 'wt-auth',
            taskTitle: '审计 middleware.ts 鉴权冲突影响面',
            filePath: 'src/auth/middleware.ts',
            handoffLabel: '派单：冲突影响审计'
          },
          now
        );

        sm.applyAgentStatusChanged(
          {
            id: 'agent-agy',
            workspaceId: 'wt-ratelimit',
            state: 'waiting',
            reason: '举手：请求批准执行 Redis 限流规则迁移脚本'
          },
          now
        );

        sm.applyAgentStatusChanged(
          {
            id: 'agent-codex',
            workspaceId: 'wt-billing',
            state: 'blocked',
            reason: '发现与 feat/auth-jwt 撞车，等待拍板合并顺序'
          },
          now
        );
      }
    },
    {
      atSec: 15,
      label: 'Gemini 跑起全量回归套件',
      run: (sm, now) => {
        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-gemini',
            agent: 'gemini',
            workspaceId: 'wt-e2e',
            terminalId: 'term-e2e-1',
            tool: 'vitest',
            input: { file_path: 'tests/e2e/auth-billing.spec.ts' }
          },
          now
        );
        sm.setWorkspaceTestStatus('wt-e2e', 'running', now, 'agent-gemini');
      }
    },
    {
      atSec: 19,
      label: '审批放行并化解文件碰撞',
      run: (sm, now) => {
        sm.resolveGate('agent-agy', 'working', now, '审批已通过：正在执行限流迁移');
        sm.resolveGate('agent-codex', 'working', now, '已改用 auth-adapter，解除文件碰撞');

        sm.applyToolHook(
          'before',
          {
            agentId: 'agent-codex',
            agent: 'codex',
            workspaceId: 'wt-billing',
            terminalId: 'term-billing-1',
            tool: 'Edit',
            input: { file_path: 'src/billing/auth-adapter.ts' },
            lineDelta: { added: 27, removed: 0 }
          },
          now
        );

        // Collision resolved because billing worktree drops its overlapping edit to middleware.ts
        const scans: GitWorkspaceScanResult[] = [
          makeGitScan(
            'wt-billing',
            'feat/billing-webhook',
            [
              { filePath: 'src/billing/stripe-hook.ts', added: 61, removed: 6 },
              { filePath: 'src/billing/auth-adapter.ts', added: 27, removed: 0 }
            ],
            now
          )
        ];

        if (agentCount === 10) {
          scans.push(
            makeGitScan('wt-search', 'feat/search-index', [{ filePath: 'src/search/indexer.ts', added: 47, removed: 9 }], now),
            makeGitScan('wt-ui', 'feat/console-ui', [{ filePath: 'src/ui/BillingCard.tsx', added: 73, removed: 12 }], now)
          );
        }

        sm.applyGitScan(scans, now);
      }
    },
    {
      atSec: 24,
      label: '测试全绿通过',
      run: (sm, now) => {
        sm.setWorkspaceTestStatus('wt-auth', 'passed', now, 'agent-claude');
        sm.setWorkspaceTestStatus('wt-billing', 'passed', now, 'agent-codex');
        sm.setWorkspaceTestStatus('wt-ratelimit', 'passed', now, 'agent-agy');
        sm.setWorkspaceTestStatus('wt-e2e', 'passed', now, 'agent-gemini');

        sm.applyAgentStatusChanged(
          { id: 'agent-sub-guard', workspaceId: 'wt-auth', state: 'done' },
          now
        );
        sm.applyAgentStatusChanged(
          { id: 'agent-claude', workspaceId: 'wt-auth', state: 'done' },
          now
        );
        sm.applyAgentStatusChanged(
          { id: 'agent-codex', workspaceId: 'wt-billing', state: 'done' },
          now
        );
        sm.applyAgentStatusChanged(
          { id: 'agent-agy', workspaceId: 'wt-ratelimit', state: 'done' },
          now
        );
        sm.applyAgentStatusChanged(
          { id: 'agent-gemini', workspaceId: 'wt-e2e', state: 'done' },
          now
        );

        if (agentCount === 10) {
          sm.setWorkspaceTestStatus('wt-search', 'passed', now, 'agent-cursor');
          sm.setWorkspaceTestStatus('wt-ui', 'passed', now, 'agent-hermes');
          const extraDone: Array<[string, string]> = [
            ['agent-cursor', 'wt-search'],
            ['agent-hermes', 'wt-ui'],
            ['agent-opencode', 'wt-auth'],
            ['agent-copilot', 'wt-billing'],
            ['agent-kimi', 'wt-ratelimit']
          ];
          for (const [id, wsId] of extraDone) {
            sm.setWorkspaceTestStatus(wsId, 'passed', now, id);
            sm.applyAgentStatusChanged({ id, workspaceId: wsId, state: 'done' }, now);
          }
        }
      }
    }
  ];
}

export const DEMO_DURATION_SEC = 30;

/**
 * Interactive 30-second Demo Script runner.
 * Drives `CollabStateMachine` smoothly on a timer or deterministically via `advanceToSecond()`.
 */
export class DemoScriptRunner {
  private readonly stateMachine: CollabStateMachine;
  private agentCount: 5 | 10;
  private readonly tickMs: number;
  private readonly loop: boolean;

  private steps: DemoStep[];
  private nextStepIndex = 0;
  private elapsedSec = 0;
  private paused = false;
  private timer: NodeJS.Timeout | null = null;

  constructor(stateMachine: CollabStateMachine, options?: DemoScriptOptions) {
    this.stateMachine = stateMachine;
    this.agentCount = options?.agentCount ?? 5;
    this.tickMs = options?.tickMs ?? 500;
    this.loop = options?.loop ?? true;
    this.steps = buildDemoTimeline(this.agentCount);
  }

  getStatus(): {
    running: boolean;
    paused: boolean;
    elapsedSec: number;
    durationSec: number;
    agentCount: 5 | 10;
  } {
    return {
      running: this.timer !== null,
      paused: this.paused,
      elapsedSec: Math.round(this.elapsedSec * 10) / 10,
      durationSec: DEMO_DURATION_SEC,
      agentCount: this.agentCount
    };
  }

  start(now = Date.now()): void {
    this.restart(now);
    if (this.timer) return;
    this.timer = setInterval(() => {
      if (this.paused) return;
      this.tick(this.tickMs / 1000, Date.now());
    }, this.tickMs);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  setAgentCount(count: 5 | 10, now = Date.now()): void {
    this.agentCount = count;
    this.steps = buildDemoTimeline(count);
    this.restart(now);
  }

  restart(now = Date.now()): void {
    this.elapsedSec = 0;
    this.nextStepIndex = 0;
    this.paused = false;
    this.runDueSteps(now);
  }

  /**
   * Advances simulation clock deterministically (great for tests and replay).
   */
  tick(deltaSec: number, now = Date.now()): void {
    this.elapsedSec += deltaSec;
    this.runDueSteps(now);

    if (this.elapsedSec >= DEMO_DURATION_SEC) {
      if (this.loop) {
        this.elapsedSec = 0;
        this.nextStepIndex = 0;
        this.runDueSteps(now);
      } else {
        this.stop();
      }
    }
  }

  private runDueSteps(now: number): void {
    while (this.nextStepIndex < this.steps.length) {
      const step = this.steps[this.nextStepIndex];
      if (!step || step.atSec > this.elapsedSec) break;
      step.run(this.stateMachine, now);
      this.nextStepIndex += 1;
    }
  }
}
