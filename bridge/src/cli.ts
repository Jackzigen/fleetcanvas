import { execFile } from 'node:child_process';
import process from 'node:process';
import { OrcaCliAdapter } from './adapters/cli.js';
import { GitScanAdapter } from './adapters/git-scan.js';
import { DemoScriptRunner } from './demo/demo-script.js';
import { FleetBridgeServer, isLoopbackHost } from './server.js';
import { CollabStateMachine } from './state/collab-state-machine.js';

export interface ParsedCliArgs {
  mode: 'demo' | 'watch';
  port: number;
  host: string;
  openBrowser: boolean;
  demoAgents: 5 | 10;
  pollMs: number;
  allowedOrigins: string[];
  help: boolean;
  version: boolean;
}

export function parseCliArgs(argv: string[]): ParsedCliArgs {
  let mode: 'demo' | 'watch' = 'watch';
  let port = 4321;
  let host = '127.0.0.1';
  let openBrowser = true;
  let demoAgents: 5 | 10 = 5;
  let pollMs = 2000;
  const allowedOrigins: string[] = [];
  let help = false;
  let version = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg) continue;
    switch (arg) {
      case '--demo':
        mode = 'demo';
        break;
      case '--watch':
        mode = 'watch';
        break;
      case '--open':
        openBrowser = true;
        break;
      case '--no-open':
        openBrowser = false;
        break;
      case '--help':
      case '-h':
        help = true;
        break;
      case '--version':
      case '-v':
        version = true;
        break;
      case '--port':
      case '-p': {
        const next = Number.parseInt(argv[i + 1] ?? '', 10);
        if (Number.isFinite(next) && next >= 0 && next <= 65535) {
          port = next;
          i += 1;
        }
        break;
      }
      case '--host': {
        const next = argv[i + 1];
        if (next) {
          host = next;
          i += 1;
        }
        break;
      }
      case '--allow-origin': {
        const next = argv[i + 1];
        if (next) {
          for (const item of next.split(',')) {
            const trimmed = item.trim();
            if (trimmed) allowedOrigins.push(trimmed);
          }
          i += 1;
        }
        break;
      }
      case '--demo-agents': {
        const next = Number.parseInt(argv[i + 1] ?? '', 10);
        if (next === 5 || next === 10) {
          demoAgents = next;
          i += 1;
        }
        break;
      }
      case '--poll-ms': {
        const next = Number.parseInt(argv[i + 1] ?? '', 10);
        if (Number.isFinite(next) && next >= 500 && next <= 60_000) {
          pollMs = next;
          i += 1;
        }
        break;
      }
      default:
        break;
    }
  }

  return { mode, port, host, openBrowser, demoAgents, pollMs, allowedOrigins, help, version };
}

function openExternalUrl(url: string): void {
  const cmd =
    process.platform === 'darwin'
      ? 'open'
      : process.platform === 'win32'
        ? 'cmd'
        : 'xdg-open';
  const args = process.platform === 'win32' ? ['/c', 'start', '', url] : [url];
  execFile(cmd, args, () => {
    // Non-fatal if browser open fails in headless terminals
  });
}

function printHelp(): void {
  console.log(`
FleetCanvas — Orca 多人实时协作画布桥接服务

用法:
  npx fleetcanvas --demo [选项]     启动内置 30 秒多人协作演示剧本（无需 Orca）
  npx fleetcanvas --watch [选项]    连接本机 Orca CLI 与 Git Worktree 实时监控

选项:
  --demo                    启用 30 秒高密度演示剧本（5 AI 同事 -> 文件撞车 -> 审批 -> 测试全绿）
  --watch                   连接真实 Orca 运行时并每 2 秒扫描 Worktree 文件碰撞（默认）
  --port, -p <端口>         本地 HTTP/WS 端口（默认 4321）
  --host <回环地址>         仅允许本机回环地址（127.0.0.1 / localhost / ::1，默认 127.0.0.1）
  --allow-origin <来源>     额外允许的本机开发页面 Origin（仅限回环地址，可多次指定）
  --demo-agents <5|10>      演示模式并发同事数量（默认 5，可选 10 用于压测）
  --poll-ms <毫秒>          真实模式 Git/CLI 扫描间隔（默认 2000）
  --no-open                 启动后不自动打开浏览器
  --version, -v             显示版本号
  --help, -h                显示帮助信息
`);
}

export async function runCli(argv: string[] = process.argv.slice(2)): Promise<void> {
  const args = parseCliArgs(argv);

  if (args.help) {
    printHelp();
    return;
  }
  if (args.version) {
    console.log('fleetcanvas 0.1.0');
    return;
  }

  if (!isLoopbackHost(args.host)) {
    throw new Error(
      `v0.1.0 仅允许绑定本机回环地址（127.0.0.1 / localhost / ::1），拒绝 --host ${args.host}`
    );
  }

  const stateMachine = new CollabStateMachine({ mode: args.mode });
  let demoRunner: DemoScriptRunner | null = null;
  let cliAdapter: OrcaCliAdapter | null = null;
  let gitAdapter: GitScanAdapter | null = null;
  let timeoutTimer: NodeJS.Timeout | null = null;

  const stopBackgroundWorkers = () => {
    if (timeoutTimer) {
      clearInterval(timeoutTimer);
      timeoutTimer = null;
    }
    demoRunner?.stop();
    cliAdapter?.stop();
    gitAdapter?.stop();
  };

  if (args.mode === 'demo') {
    demoRunner = new DemoScriptRunner(stateMachine, {
      agentCount: args.demoAgents,
      tickMs: 500,
      loop: true
    });
    demoRunner.start();
  } else {
    cliAdapter = new OrcaCliAdapter({
      intervalMs: Math.max(args.pollMs, 1500),
      onData: (payload, now) => {
        stateMachine.ingestProjectsAndWorkspaces(payload.projects, payload.workspaces, now);
        stateMachine.ingestAgents(payload.agents, now, {
          replaceMissing: true,
          cursors: payload.cursors,
          gateNotesByAgent: payload.gateNotesByAgent,
          unboundGates: payload.unboundGates
        });
        if (payload.partialErrors.length > 0) {
          stateMachine.setAdapterHealth('cli', 'degraded', now, payload.partialErrors[0]);
        } else {
          stateMachine.setAdapterHealth('cli', 'connected', now);
        }
      },
      onUnavailable: (reason, now) => {
        stateMachine.handleHostDisconnected(reason, now);
      },
      onRecovered: (now) => {
        stateMachine.handleHostRecovered(now);
      }
    });

    gitAdapter = new GitScanAdapter({
      intervalMs: args.pollMs,
      getWorkspaces: () => stateMachine.getWorkspacesForScan(),
      onScanResults: (results, scanGeneration) => {
        stateMachine.applyGitScan(results, Date.now(), { scanGeneration });
      },
      onError: (err) => {
        stateMachine.setAdapterHealth('gitScan', 'degraded', Date.now(), err.message);
      }
    });

    cliAdapter.start();
    gitAdapter.start();

    timeoutTimer = setInterval(() => {
      stateMachine.sweepTimeouts();
    }, 5000);
    timeoutTimer.unref?.();
  }

  const server = new FleetBridgeServer({
    stateMachine,
    port: args.port,
    host: args.host,
    allowedOrigins: args.allowedOrigins,
    demoRunner
  });

  let bound: { host: string; port: number; url: string };
  try {
    bound = await server.start();
  } catch (error) {
    stopBackgroundWorkers();
    await server.stop().catch(() => undefined);
    throw error;
  }

  console.log('');
  console.log('  FleetCanvas 本地协作服务已启动');
  console.log(
    `  运行模式 : ${
      args.mode === 'demo'
        ? `演示剧本（${args.demoAgents} 位 AI 同事 · 30 秒循环）`
        : '实时监听 Orca (--watch，只读监控；终端跳转需使用 Orca 伴生插件)'
    }`
  );
  console.log(`  画布地址 : ${bound.url}`);
  console.log(`  实时流   : ws://${bound.host === '::1' ? '[::1]' : bound.host}:${bound.port}/ws  |  ${bound.url}/events`);
  console.log('  按 Ctrl+C 安全退出');
  console.log('');

  if (args.openBrowser) {
    openExternalUrl(bound.url);
  }

  const shutdown = async () => {
    stopBackgroundWorkers();
    await server.stop();
    process.exit(0);
  };

  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}
