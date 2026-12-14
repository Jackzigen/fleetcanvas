import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import activate, {
  deactivate,
  resolvePluginWebDist,
  type CompactRadarSummary,
  type OrcaPluginWorkerApi
} from '../src/worker.js';

const pluginRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(pluginRoot, '..');
const rawServers: http.Server[] = [];
const tempDirs: string[] = [];

afterEach(async () => {
  await deactivate();
  while (rawServers.length > 0) {
    const s = rawServers.pop();
    if (s) {
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  }
  while (tempDirs.length > 0) {
    const d = tempDirs.pop();
    if (d) rmSync(d, { recursive: true, force: true });
  }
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

describe('Orca Manifest v2 伴生插件合规、端口降级与 Worker 生命周期测试', () => {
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
    expect(panelHtml).not.toMatch(/https?:\/\/(?!127\.0\.0\.1)/i);
    expect(panelHtml).toContain('打开宽屏协作画布');
  });

  it('Blocker 3: resolvePluginWebDist 优先加载插件自身发布目录内的 web/ 资源', () => {
    const fakeRelease = mkdtempSync(path.join(tmpdir(), 'fc-plugin-release-'));
    tempDirs.push(fakeRelease);
    const distDir = path.join(fakeRelease, 'dist');
    const webDir = path.join(fakeRelease, 'web');
    mkdirSync(distDir, { recursive: true });
    mkdirSync(webDir, { recursive: true });
    writeFileSync(path.join(webDir, 'index.html'), '<!doctype html><div id="root"></div>');

    const resolved = resolvePluginWebDist(`file://${path.join(distDir, 'worker.mjs')}`);
    expect(resolved).toBe(webDir);

    // If release/orca-plugin has been assembled, assert self-contained files exist
    const releaseRoot = path.join(repoRoot, 'release', 'orca-plugin');
    if (existsSync(releaseRoot)) {
      expect(existsSync(path.join(releaseRoot, 'orca-plugin.json'))).toBe(true);
      expect(existsSync(path.join(releaseRoot, 'panel.html'))).toBe(true);
      expect(existsSync(path.join(releaseRoot, 'dist', 'worker.mjs'))).toBe(true);
      expect(existsSync(path.join(releaseRoot, 'web', 'index.html'))).toBe(true);
      expect(existsSync(path.join(releaseRoot, 'LICENSE'))).toBe(true);
      expect(existsSync(path.join(releaseRoot, 'THIRD_PARTY_LICENSES.txt'))).toBe(true);
    }
  });

  it('activate 启本地桥接、注册雷达处理器与观察型工具钩子，并支持一键跳回终端', async () => {
    const mock = createMockOrcaWorker(0);
    await activate(mock.orca);

    const summaryHandler = mock.panelHandlers.get('fleet.summary');
    expect(summaryHandler).toBeDefined();
    const summary = (await summaryHandler?.({})) as CompactRadarSummary;

    expect(summary.canvasUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(summary.agents).toHaveLength(1);
    expect(summary.agents[0]?.name).toBe('Claude 架构师');
    expect(summary.gates).toHaveLength(1);

    const healthRes = await fetch(`${summary.canvasUrl}/api/health`);
    expect(healthRes.status).toBe(200);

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

    const focusHandler = mock.panelHandlers.get('fleet.focus');
    const focusRes = await focusHandler?.({ workspaceId: 'wt-1', terminalId: 'term-1' });
    expect(focusRes).toEqual({ focused: true, via: 'terminal.focus' });
    expect(mock.callMock).toHaveBeenCalledWith('terminal.focus', { terminalId: 'term-1' });

    const cmdHandler = mock.commands.get('show-canvas-url');
    expect(await cmdHandler?.()).toContain(summary.canvasUrl);
  });

  it('Blocker 6: 配置端口被占用（EADDRINUSE）时可靠回退随机回环端口', async () => {
    const blocker = http.createServer((_req, res) => res.end('occupied'));
    rawServers.push(blocker);
    const occupiedPort = await new Promise<number>((resolve, reject) => {
      blocker.once('error', reject);
      blocker.listen(0, '127.0.0.1', () => {
        const addr = blocker.address();
        resolve(typeof addr === 'object' && addr ? addr.port : 0);
      });
    });

    const mock = createMockOrcaWorker(occupiedPort);
    await activate(mock.orca);

    const summary = (await mock.panelHandlers.get('fleet.summary')?.({})) as CompactRadarSummary;
    expect(summary.canvasUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(summary.canvasUrl).not.toBe(`http://127.0.0.1:${occupiedPort}`);

    const healthRes = await fetch(`${summary.canvasUrl}/api/health`);
    expect(healthRes.status).toBe(200);
  });

  it('Should-fix 3: deactivate 清理已挂起的 throttleTimer，停用后不再推送 panel.post', async () => {
    const mock = createMockOrcaWorker(0);
    await activate(mock.orca);

    // Fire a tool hook which schedules the 250ms throttleTimer on activeRuntime
    mock.hooks.get('agent.tool.before')?.(
      {
        agent: 'claude',
        workspaceId: 'wt-1',
        terminalId: 'term-1',
        tool: 'Edit',
        input: { file_path: 'src/a.ts' }
      },
      () => undefined
    );

    const postedBefore = mock.posted.length;
    await deactivate();

    // Wait past the 250ms throttle window -> timer must have been cleared cleanly!
    await new Promise((resolve) => setTimeout(resolve, 350));
    expect(mock.posted.length).toBe(postedBefore);
  });
});
