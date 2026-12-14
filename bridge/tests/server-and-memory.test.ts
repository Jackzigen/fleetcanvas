import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import {
  CollabStateMachine,
  DemoScriptRunner,
  FleetBridgeServer,
  resolveDefaultWebDist,
  type CollabSnapshot
} from '../src/index.js';

const bridgeRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const servers: FleetBridgeServer[] = [];
const rawServers: http.Server[] = [];
const tempDirs: string[] = [];

function createTempDir(prefix: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (servers.length > 0) {
    const s = servers.pop();
    if (s) await s.stop();
  }
  while (rawServers.length > 0) {
    const rs = rawServers.pop();
    if (rs) {
      await new Promise<void>((resolve) => rs.close(() => resolve()));
    }
  }
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe('FleetBridgeServer — HTTP / WebSocket / SSE、安全边界、端口冲突与发布入口回归测试', () => {
  it('启动 --demo 服务，HTTP/WS/SSE 均能实时收到 5 Agent 协作快照与带令牌控制响应', async () => {
    const sm = new CollabStateMachine({ mode: 'demo' });
    const runner = new DemoScriptRunner(sm, { agentCount: 5, tickMs: 1000, loop: true });
    runner.restart();

    const server = new FleetBridgeServer({
      stateMachine: sm,
      port: 0,
      staticDir: null,
      demoRunner: runner,
      onFocusRequest: async (req) => ({
        focused: Boolean(req.workspaceId),
        via: 'workspace.open'
      })
    });
    servers.push(server);
    const bound = await server.start();

    // 1. HTTP health + snapshot (no wildcard CORS!)
    const healthRes = await fetch(`${bound.url}/api/health`);
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('access-control-allow-origin')).toBeNull();
    const health = (await healthRes.json()) as { ok: boolean; mode: string };
    expect(health.ok).toBe(true);
    expect(health.mode).toBe('demo');

    const snapRes = await fetch(`${bound.url}/api/snapshot`);
    const snap = (await snapRes.json()) as CollabSnapshot;
    expect(snap.workspaces.length).toBe(4);
    expect(snap.agents.length).toBe(4);
    expect(snap.bootId).toBeTruthy();

    // 2. WebSocket receives initial snapshot & subsequent live collision broadcast
    const wsMessages: Array<{ type: string; payload?: CollabSnapshot }> = [];
    const ws = new WebSocket(`ws://127.0.0.1:${bound.port}/ws?token=${server.sessionToken}`);

    await new Promise<void>((resolve, reject) => {
      ws.once('error', reject);
      ws.on('message', (data) => {
        wsMessages.push(JSON.parse(data.toString('utf8')));
        if (wsMessages.length === 1) {
          runner.tick(6);
        }
        if (wsMessages.length >= 2) {
          resolve();
        }
      });
    });

    expect(wsMessages[0]?.type).toBe('snapshot');
    const latestWsSnap = wsMessages[wsMessages.length - 1]?.payload;
    expect(latestWsSnap?.conflicts.length).toBeGreaterThanOrEqual(1);
    ws.close();

    // 3. SSE stream sends initial snapshot event
    const sseController = new AbortController();
    const sseRes = await fetch(`${bound.url}/events`, { signal: sseController.signal });
    expect(sseRes.headers.get('content-type')).toContain('text/event-stream');
    expect(sseRes.headers.get('access-control-allow-origin')).toBeNull();
    const reader = sseRes.body?.getReader();
    const firstChunk = await reader?.read();
    const sseText = new TextDecoder().decode(firstChunk?.value);
    expect(sseText).toContain('event: snapshot');
    expect(sseText).toContain('acme-platform');
    sseController.abort();

    // 4. Focus endpoint forwards to callback when session token & JSON Content-Type are provided
    const focusRes = await fetch(`${bound.url}/api/focus`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-FleetCanvas-Token': server.sessionToken
      },
      body: JSON.stringify({ workspaceId: 'wt-auth', terminalId: 'term-auth-1' })
    });
    expect(focusRes.status).toBe(200);
    const focusJson = (await focusRes.json()) as { focused: boolean; via: string };
    expect(focusJson).toEqual({ focused: true, via: 'workspace.open' });

    runner.stop();
  });

  it('Blocker 4: 拒绝非回环监听、未知 Origin、伪造 Host、跨站头与未授权控制请求', async () => {
    const sm = new CollabStateMachine({ mode: 'watch' });

    // Non-loopback host forbidden in v0.1.0
    expect(
      () => new FleetBridgeServer({ stateMachine: sm, host: '0.0.0.0', port: 0, staticDir: null })
    ).toThrow(/回环地址/);
    expect(
      () => new FleetBridgeServer({ stateMachine: sm, host: '192.168.1.20', port: 0, staticDir: null })
    ).toThrow(/回环地址/);

    const server = new FleetBridgeServer({
      stateMachine: sm,
      port: 0,
      staticDir: null,
      allowedOrigins: ['http://127.0.0.1:5173'],
      onFocusRequest: async () => ({ focused: true, via: 'terminal.focus' })
    });
    servers.push(server);
    const bound = await server.start();

    // 1. Unknown Origin rejected on HTTP GET, OPTIONS, SSE, POST
    const evilSnap = await fetch(`${bound.url}/api/snapshot`, {
      headers: { Origin: 'https://evil.example' }
    });
    expect(evilSnap.status).toBe(403);
    expect(evilSnap.headers.get('access-control-allow-origin')).toBeNull();

    const evilOpt = await fetch(`${bound.url}/api/snapshot`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example' }
    });
    expect(evilOpt.status).toBe(403);

    const evilSse = await fetch(`${bound.url}/events`, {
      headers: { Origin: 'https://evil.example' }
    });
    expect(evilSse.status).toBe(403);

    const crossSite = await fetch(`${bound.url}/api/snapshot`, {
      headers: { 'Sec-Fetch-Site': 'cross-site' }
    });
    expect(crossSite.status).toBe(403);

    // 2. Explicitly allowed loopback dev origin succeeds with exact origin (never *)
    const devRes = await fetch(`${bound.url}/api/snapshot`, {
      headers: { Origin: 'http://127.0.0.1:5173' }
    });
    expect(devRes.status).toBe(200);
    expect(devRes.headers.get('access-control-allow-origin')).toBe('http://127.0.0.1:5173');

    // 3. DNS rebinding via spoofed Host header rejected with 403
    const rebindStatus = await new Promise<number>((resolve, reject) => {
      const sock = net.connect(bound.port, '127.0.0.1', () => {
        sock.write(`GET /api/snapshot HTTP/1.1\r\nHost: evil.example:${bound.port}\r\nConnection: close\r\n\r\n`);
      });
      let buf = '';
      sock.on('data', (chunk) => {
        buf += chunk.toString('utf8');
      });
      sock.on('end', () => {
        const match = buf.match(/^HTTP\/1\.1 (\d{3})/);
        resolve(match ? Number(match[1]) : 0);
      });
      sock.on('error', reject);
    });
    expect(rebindStatus).toBe(403);

    // 4. WebSocket upgrade rejects unknown Origin
    const wsEvilError = await new Promise<string>((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${bound.port}/ws`, {
        headers: { Origin: 'https://evil.example' }
      });
      ws.once('unexpected-response', (_req, res) => {
        resolve(`status:${res.statusCode}`);
        ws.close();
      });
      ws.once('error', (err) => {
        resolve(`error:${err.message}`);
      });
      ws.once('open', () => {
        ws.close();
        resolve('opened');
      });
    });
    expect(wsEvilError).toContain('403');

    // 5. Control endpoints enforce Content-Type & session token
    const badContentType = await fetch(`${bound.url}/api/focus`, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain',
        'X-FleetCanvas-Token': server.sessionToken
      },
      body: JSON.stringify({ workspaceId: 'wt-1' })
    });
    expect(badContentType.status).toBe(415);

    const missingToken = await fetch(`${bound.url}/api/focus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'wt-1' })
    });
    expect(missingToken.status).toBe(401);

    // 6. WS control frame without token is rejected
    const wsUnauth = new WebSocket(`ws://127.0.0.1:${bound.port}/ws`);
    const wsFocusReply = await new Promise<{ focused: boolean; reason?: string }>((resolve, reject) => {
      wsUnauth.once('error', reject);
      wsUnauth.on('message', (data) => {
        const parsed = JSON.parse(data.toString('utf8')) as { type: string; payload?: unknown };
        if (parsed.type === 'snapshot') {
          wsUnauth.send(JSON.stringify({ type: 'focus', workspaceId: 'wt-1', terminalId: 'term-1' }));
        } else if (parsed.type === 'focus.result') {
          resolve(parsed.payload as { focused: boolean; reason?: string });
        }
      });
    });
    wsUnauth.close();
    expect(wsFocusReply.focused).toBe(false);
    expect(wsFocusReply.reason).toContain('令牌');
  });

  it('Blocker 5: 真实 watch 模式下调用 Demo 审批接口（HTTP 与 WS）被拒绝且不篡改 blocked 状态', async () => {
    const sm = new CollabStateMachine({ mode: 'watch' });
    const now = Date.now();
    sm.applyAgentStatusChanged(
      {
        id: 'real-agent-1',
        workspaceId: 'wt-real',
        state: 'blocked',
        reason: '等待审批真实命令'
      },
      now
    );

    const server = new FleetBridgeServer({
      stateMachine: sm,
      port: 0,
      staticDir: null,
      demoRunner: null
    });
    servers.push(server);
    const bound = await server.start();

    // HTTP attempt in watch mode
    const httpRes = await fetch(`${bound.url}/api/demo/control`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-FleetCanvas-Token': server.sessionToken
      },
      body: JSON.stringify({ action: 'approve', agentId: 'real-agent-1' })
    });
    expect(httpRes.status).toBe(403);
    const httpJson = (await httpRes.json()) as { ok: boolean; reason?: string };
    expect(httpJson.ok).toBe(false);
    expect(sm.getSnapshot().agents[0]?.state).toBe('blocked');
    expect(sm.getSnapshot().gates).toHaveLength(1);

    // WS attempt in watch mode even with valid session token
    const ws = new WebSocket(`ws://127.0.0.1:${bound.port}/ws?token=${server.sessionToken}`);
    const wsStatus = await new Promise<{ ok: boolean; reason?: string }>((resolve, reject) => {
      ws.once('error', reject);
      ws.on('message', (raw) => {
        const msg = JSON.parse(raw.toString('utf8')) as { type: string; payload?: unknown };
        if (msg.type === 'snapshot') {
          ws.send(JSON.stringify({ type: 'demo.control', action: 'approve', agentId: 'real-agent-1' }));
        } else if (msg.type === 'demo.status') {
          resolve(msg.payload as { ok: boolean; reason?: string });
        }
      });
    });
    ws.close();

    expect(wsStatus.ok).toBe(false);
    expect(sm.getSnapshot().agents[0]?.state).toBe('blocked');
    expect(sm.getSnapshot().gates).toHaveLength(1);
  });

  it('Blocker 6: 端口占用（EADDRINUSE）时启动可靠进入拒绝分支且不泄漏监听或定时器', async () => {
    const blocker = http.createServer((_req, res) => res.end('busy'));
    rawServers.push(blocker);
    const busyPort = await new Promise<number>((resolve, reject) => {
      blocker.once('error', reject);
      blocker.listen(0, '127.0.0.1', () => {
        const addr = blocker.address();
        resolve(typeof addr === 'object' && addr ? addr.port : 0);
      });
    });

    const sm = new CollabStateMachine({ mode: 'plugin' });
    const server = new FleetBridgeServer({
      stateMachine: sm,
      port: busyPort,
      host: '127.0.0.1',
      staticDir: null
    });
    servers.push(server);

    await expect(server.start()).rejects.toMatchObject({ code: 'EADDRINUSE' });
    expect(server.clientCount).toBe(0);
    // Clean stop after failed start must succeed without hanging
    await expect(server.stop()).resolves.toBeUndefined();
  });

  it('Blocker 1 & Blocker 2: Unix .bin/fleetcanvas 符号链接入口可用，且打包配置与 web 资源解析正确', () => {
    const pkg = JSON.parse(readFileSync(path.join(bridgeRoot, 'package.json'), 'utf8')) as {
      bin?: Record<string, string>;
      files?: string[];
      scripts?: Record<string, string>;
    };
    expect(pkg.bin?.fleetcanvas).toBe('./dist/bin.js');
    expect(pkg.files).toEqual(expect.arrayContaining(['dist', 'README.md', 'LICENSE']));
    expect(pkg.scripts?.prepack).toBeTruthy();

    // Verify resolveDefaultWebDist prioritizes `<currentDir>/web` (installed npm layout)
    const fakePkg = createTempDir('fc-web-resolve-');
    const fakeDist = path.join(fakePkg, 'dist');
    const fakeWeb = path.join(fakeDist, 'web');
    mkdirSync(fakeWeb, { recursive: true });
    writeFileSync(path.join(fakeWeb, 'index.html'), '<!doctype html><div id="root"></div>');
    const resolved = resolveDefaultWebDist(`file://${path.join(fakeDist, 'server.js')}`);
    expect(resolved).toBe(fakeWeb);

    // Verify real Unix symlink `.bin/fleetcanvas -> dist/bin.js` prints version (never silent exit)
    const builtBin = path.join(bridgeRoot, 'dist', 'bin.js');
    expect(existsSync(builtBin)).toBe(true);
    const binDir = createTempDir('fc-bin-symlink-');
    const symlinkPath = path.join(binDir, 'fleetcanvas');
    symlinkSync(builtBin, symlinkPath);

    const out = execFileSync(process.execPath, [symlinkPath, '--version'], {
      encoding: 'utf8'
    }).trim();
    expect(out).toBe('fleetcanvas 0.1.0');
  });

  it('10 Agent 并发高密度压测（10 轮 30 秒剧本）缓冲区严格有界且无内存泄漏', () => {
    const sm = new CollabStateMachine({ mode: 'demo', maxActivities: 80 });
    const runner = new DemoScriptRunner(sm, { agentCount: 10, loop: true });
    let now = 1_700_000_000_000;

    runner.restart(now);
    for (let i = 0; i < 60; i += 1) {
      runner.tick(0.5, (now += 500));
    }

    const heapBefore = process.memoryUsage().heapUsed;

    let peakConflicts = 0;
    let peakAgents = 0;
    for (let cycle = 0; cycle < 10; cycle += 1) {
      for (let i = 0; i < 60; i += 1) {
        runner.tick(0.5, (now += 500));
        const s = sm.getSnapshot(now);
        if (s.conflicts.length > peakConflicts) peakConflicts = s.conflicts.length;
        if (s.agents.length > peakAgents) peakAgents = s.agents.length;
      }
    }

    const finalSnap = sm.getSnapshot(now);
    const heapAfter = process.memoryUsage().heapUsed;
    const deltaMb = (heapAfter - heapBefore) / (1024 * 1024);

    expect(peakAgents).toBe(10);
    expect(peakConflicts).toBeGreaterThanOrEqual(3);
    expect(finalSnap.activities.length).toBeLessThanOrEqual(80);
    expect(finalSnap.handoffs.length).toBeLessThanOrEqual(5);
    expect(deltaMb).toBeLessThan(25);
  });
});
