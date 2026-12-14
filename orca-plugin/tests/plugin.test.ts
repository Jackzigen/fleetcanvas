import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import activate, {
  deactivate,
  type CompactRadarSummary,
  type OrcaPluginWorkerApi
} from '../src/worker.js';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

afterEach(async () => {
  await deactivate();
});

function createMockOrcaWorker(port = 0) {
  const panelHandlers = new Map<string, (input: unknown) => unknown>();
  const commands = new Map<string, (args?: unknown) => unknown>();
  const events = new Map<string, (payload: unknown) => void>();
  const hooks = new Map<string, (event: unknown, next: () => unknown) => unknown>();
  const posted: Array<{ event: string; payload: unknown }> = [];

  const callMock = vi.fn(async (method: string) => {
    switch (method) {
      case 'project.list':
        return { projects: [{ id: 'p1', name: 'acme', kind: 'git', hostId: 'local', path: '/tmp/acme' }] };
      case 'workspace.list':
        return {
          workspaces: [
            {
              id: 'wt-1',
              kind: 'worktree',
              name: 'feat-auth',
              projectId: 'p1',
              path: '/tmp/acme-wt1',
              branch: 'feat/auth',
              hostId: 'local'
            }
          ]
        };
      case 'agents.list':
        return {
          agents: [
            {
              terminalId: 'term-1',
              title: 'Claude 架构师',
              agent: 'claude',
              state: 'waiting',
              stateStartedAt: Date.now()
            }
          ]
        };
      case 'terminal.focus':
        return { focused: true };
      case 'workspace.open':
        return { opened: true };
      case 'statusBar.update':
        return { ok: true };
      default:
        return {};
    }
  });

  const orca: OrcaPluginWorkerApi = {
    api: { major: 1, minor: 10 },
    host: {
      has: (m) =>
        [
          'project.list',
          'workspace.list',
          'agents.list',
          'terminal.focus',
          'workspace.open',
          'statusBar.update',
          'settings.get'
        ].includes(m),
      call: callMock as OrcaPluginWorkerApi['host']['call']
    },
    events: {
      on: (ev, fn) => {
        events.set(ev, fn);
        return { dispose: () => events.delete(ev) };
      }
    },
    hooks: {
      on: (hk, fn) => {
        hooks.set(hk, fn);
        return { dispose: () => hooks.delete(hk) };
      }
    },
    commands: {
      register: (id, fn) => {
        commands.set(id, fn);
        return { dispose: () => commands.delete(id) };
      }
    },
    panels: {
      handle: (name, fn) => {
        panelHandlers.set(name, fn);
        return { dispose: () => panelHandlers.delete(name) };
      },
      post: (event, payload) => {
        posted.push({ event, payload });
      }
    },
    settings: {
      get: async (key) => {
        if (key === 'bridgePort') return port;
        if (key === 'scanIntervalMs') return 60_000;
        return undefined;
      }
    },
    log: vi.fn()
  };

  return { orca, panelHandlers, commands, events, hooks, posted, callMock };
}

describe('Orca Manifest v2 伴生插件合规与 Worker 测试', () => {
  it('Manifest v2 严格遵守 Orca 商店政策（无 orca- 前缀、零遥测、只读+聚焦最小权限）', () => {
    const manifestPath = path.join(pluginRoot, 'orca-plugin.json');
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as Record<string, unknown>;

    expect(manifest.manifestVersion).toBe(2);
    expect(manifest.execution).toBe('trusted-worker');
    expect(manifest.id).toBe('fleetcanvas');
    expect(String(manifest.id).startsWith('orca-')).toBe(false);
    expect(manifest.publisher).toBeUndefined();
    expect(manifest.license).toBe('MIT');

    const capabilities = (manifest.capabilities as Array<{ kind: string }>).map((c) => c.kind);
    expect(capabilities).toContain('workspace:read');
    expect(capabilities).toContain('agent:read');
    expect(capabilities).not.toContain('terminal:send');
    expect(capabilities).not.toContain('agent:launch');

    const panelPath = path.join(pluginRoot, 'panel.html');
    expect(existsSync(panelPath)).toBe(true);
    const panelHtml = readFileSync(panelPath, 'utf8');
    // Sandboxed UI must not embed external network analytics/CDN URLs
    expect(panelHtml).not.toMatch(/https?:\/\/(?!127\.0\.0\.1)/i);
    expect(panelHtml).toContain('打开宽屏协作画布');
  });

  it('activate 启本地桥接、注册雷达处理器与观察型工具钩子，并支持一键跳回终端', async () => {
    const mock = createMockOrcaWorker(0);
    await activate(mock.orca);

    // 1. Panel requests compact summary
    const summaryHandler = mock.panelHandlers.get('fleet.summary');
    expect(summaryHandler).toBeDefined();
    const summary = (await summaryHandler?.({})) as CompactRadarSummary;

    expect(summary.canvasUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(summary.agents).toHaveLength(1);
    expect(summary.agents[0]?.name).toBe('Claude 架构师');
    expect(summary.gates).toHaveLength(1);

    // 2. Local bridge HTTP health check is live
    const healthRes = await fetch(`${summary.canvasUrl}/api/health`);
    expect(healthRes.status).toBe(200);

    // 3. Observational agent.tool.before hook updates cursor without ever blocking Orca
    const beforeHook = mock.hooks.get('agent.tool.before');
    expect(beforeHook).toBeDefined();
    const hookResult = beforeHook?.(
      {
        agent: 'claude',
        workspaceId: 'wt-1',
        terminalId: 'term-1',
        tool: 'Edit',
        input: { file_path: 'src/auth/jwt.ts' }
      },
      () => undefined
    );
    expect(hookResult).toBeUndefined();

    const updated = (await summaryHandler?.({})) as CompactRadarSummary;
    expect(updated.agents[0]?.actionLabel).toContain('jwt.ts');

    // 4. Panel focus request routes straight to terminal.focus
    const focusHandler = mock.panelHandlers.get('fleet.focus');
    const focusRes = await focusHandler?.({ workspaceId: 'wt-1', terminalId: 'term-1' });
    expect(focusRes).toEqual({ focused: true, via: 'terminal.focus' });
    expect(mock.callMock).toHaveBeenCalledWith('terminal.focus', { terminalId: 'term-1' });

    // 5. Command registration returns Chinese canvas URL notice
    const cmdHandler = mock.commands.get('open-canvas');
    expect(await cmdHandler?.()).toContain(summary.canvasUrl);
  });
});
