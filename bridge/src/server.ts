import { existsSync, readFileSync, statSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';
import type { FocusRequest, FocusResult } from './adapters/host-api.js';
import type { DemoScriptRunner } from './demo/demo-script.js';
import type { CollabStateMachine } from './state/collab-state-machine.js';
import type { CollabSnapshot } from './types.js';

export interface FleetBridgeServerOptions {
  stateMachine: CollabStateMachine;
  port?: number;
  host?: string;
  staticDir?: string | null;
  demoRunner?: DemoScriptRunner | null;
  onFocusRequest?: (req: FocusRequest) => Promise<FocusResult>;
}

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2'
};

function resolveDefaultWebDist(): string | null {
  try {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    const candidates = [
      path.resolve(currentDir, '../../web/dist'),
      path.resolve(currentDir, '../../../web/dist')
    ];
    for (const dir of candidates) {
      if (existsSync(path.join(dir, 'index.html'))) {
        return dir;
      }
    }
  } catch {
    // Ignore when bundled into another host environment
  }
  return null;
}

function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total <= 64 * 1024) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        const parsed: unknown = text ? JSON.parse(text) : {};
        resolve(typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

/**
 * Local HTTP + WebSocket (/ws) + SSE (/events) server for FleetCanvas.
 * Binds strictly to 127.0.0.1 by default (zero telemetry, local-only privacy).
 */
export class FleetBridgeServer {
  private readonly stateMachine: CollabStateMachine;
  private readonly requestedPort: number;
  private readonly host: string;
  private readonly staticDir: string | null;
  private readonly demoRunner: DemoScriptRunner | null;
  private readonly onFocusRequest?: (req: FocusRequest) => Promise<FocusResult>;

  private server: http.Server | null = null;
  private wss: WebSocketServer | null = null;
  private sseClients = new Set<ServerResponse>();
  private unsubscribeState: (() => void) | null = null;
  private keepaliveTimer: NodeJS.Timeout | null = null;
  private startedAt = 0;
  private actualPort = 0;

  constructor(options: FleetBridgeServerOptions) {
    this.stateMachine = options.stateMachine;
    this.requestedPort = options.port ?? 4321;
    this.host = options.host ?? '127.0.0.1';
    this.staticDir =
      options.staticDir === undefined ? resolveDefaultWebDist() : options.staticDir;
    this.demoRunner = options.demoRunner ?? null;
    this.onFocusRequest = options.onFocusRequest;
  }

  get url(): string {
    return `http://${this.host}:${this.actualPort || this.requestedPort}`;
  }

  get port(): number {
    return this.actualPort || this.requestedPort;
  }

  get clientCount(): number {
    return (this.wss?.clients.size ?? 0) + this.sseClients.size;
  }

  async start(): Promise<{ host: string; port: number; url: string }> {
    if (this.server) {
      return { host: this.host, port: this.port, url: this.url };
    }

    this.startedAt = Date.now();
    this.server = http.createServer((req, res) => {
      void this.handleHttpRequest(req, res);
    });

    this.wss = new WebSocketServer({ server: this.server, path: '/ws' });
    this.wss.on('connection', (socket) => {
      this.handleWsConnection(socket);
    });

    this.unsubscribeState = this.stateMachine.subscribe((snapshot) => {
      this.broadcastSnapshot(snapshot);
    });

    this.keepaliveTimer = setInterval(() => {
      for (const res of this.sseClients) {
        try {
          res.write(': keepalive\n\n');
        } catch {
          this.sseClients.delete(res);
        }
      }
    }, 15_000);
    this.keepaliveTimer.unref?.();

    await new Promise<void>((resolve, reject) => {
      this.server?.once('error', reject);
      this.server?.listen(this.requestedPort, this.host, () => {
        const addr = this.server?.address();
        if (addr && typeof addr === 'object') {
          this.actualPort = addr.port;
        } else {
          this.actualPort = this.requestedPort;
        }
        resolve();
      });
    });

    return { host: this.host, port: this.actualPort, url: this.url };
  }

  async stop(): Promise<void> {
    if (this.keepaliveTimer) {
      clearInterval(this.keepaliveTimer);
      this.keepaliveTimer = null;
    }
    if (this.unsubscribeState) {
      this.unsubscribeState();
      this.unsubscribeState = null;
    }
    for (const res of this.sseClients) {
      try {
        res.end();
      } catch {
        // Ignore
      }
    }
    this.sseClients.clear();

    if (this.wss) {
      for (const client of this.wss.clients) {
        try {
          client.terminate();
        } catch {
          // Ignore
        }
      }
      await new Promise<void>((resolve) => {
        this.wss?.close(() => resolve());
      });
      this.wss = null;
    }

    if (this.server) {
      this.server.closeIdleConnections?.();
      this.server.closeAllConnections?.();
      await new Promise<void>((resolve) => {
        this.server?.close(() => resolve());
      });
      this.server = null;
    }
  }

  private setCorsHeaders(res: ServerResponse): void {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }

  private sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
    this.setCorsHeaders(res);
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
  }

  private async handleHttpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const rawUrl = req.url ?? '/';
    const urlObj = new URL(rawUrl, `http://${this.host}:${this.port}`);
    const pathname = urlObj.pathname;

    if (req.method === 'OPTIONS') {
      this.setCorsHeaders(res);
      res.statusCode = 204;
      res.end();
      return;
    }

    if (pathname === '/api/health' && req.method === 'GET') {
      const snapshot = this.stateMachine.getSnapshot();
      this.sendJson(res, 200, {
        ok: true,
        mode: snapshot.mode,
        uptimeMs: Date.now() - this.startedAt,
        clients: this.clientCount,
        snapshotVersion: snapshot.version,
        demo: this.demoRunner?.getStatus() ?? null
      });
      return;
    }

    if (pathname === '/api/snapshot' && req.method === 'GET') {
      this.sendJson(res, 200, this.stateMachine.getSnapshot());
      return;
    }

    if (pathname === '/events' && req.method === 'GET') {
      this.handleSseConnection(req, res);
      return;
    }

    if (pathname === '/api/focus' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = await this.dispatchFocus({
        workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : null,
        terminalId: typeof body.terminalId === 'string' ? body.terminalId : null
      });
      this.sendJson(res, 200, result);
      return;
    }

    if (pathname === '/api/demo/control' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const result = this.handleDemoControl(body);
      this.sendJson(res, 200, result);
      return;
    }

    // Serve built Web canvas if available
    if (this.staticDir && req.method === 'GET') {
      if (this.tryServeStatic(pathname, res)) {
        return;
      }
    }

    // Fallback diagnostic landing page when web/dist is not yet built
    if (pathname === '/' && req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.end(
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><title>FleetCanvas Bridge</title></head>` +
          `<body style="font-family:system-ui,sans-serif;padding:32px;color:#0f172a;background:#f8fafc;">` +
          `<h1>FleetCanvas 本地桥接服务已就绪</h1>` +
          `<p>API 快照：<a href="/api/snapshot">/api/snapshot</a> · 实时流：<code>/ws</code> / <code>/events</code></p>` +
          `<p>如需打开完整 Figma 风画布，请先构建前端 <code>pnpm --filter @fleetcanvas/web build</code> 或运行 <code>pnpm --filter @fleetcanvas/web dev</code>。</p>` +
          `</body></html>`
      );
      return;
    }

    this.sendJson(res, 404, { ok: false, error: '未找到对应接口或资源' });
  }

  private tryServeStatic(pathname: string, res: ServerResponse): boolean {
    if (!this.staticDir) return false;
    const decoded = decodeURIComponent(pathname);
    const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    const candidate = path.resolve(this.staticDir, relative);
    const rootWithSep = this.staticDir.endsWith(path.sep)
      ? this.staticDir
      : `${this.staticDir}${path.sep}`;

    if (candidate !== this.staticDir && !candidate.startsWith(rootWithSep)) {
      return false;
    }

    let target = candidate;
    if (!existsSync(target) || statSync(target).isDirectory()) {
      // SPA fallback for client routes
      if (!path.extname(relative)) {
        target = path.join(this.staticDir, 'index.html');
      } else {
        return false;
      }
    }

    if (!existsSync(target)) return false;
    const ext = path.extname(target).toLowerCase();
    res.statusCode = 200;
    res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');
    res.end(readFileSync(target));
    return true;
  }

  private handleSseConnection(req: IncomingMessage, res: ServerResponse): void {
    this.setCorsHeaders(res);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    });

    this.sseClients.add(res);
    const initial = this.stateMachine.getSnapshot();
    res.write(`event: snapshot\ndata: ${JSON.stringify(initial)}\n\n`);

    req.on('close', () => {
      this.sseClients.delete(res);
    });
  }

  private handleWsConnection(socket: WebSocket): void {
    const initial = this.stateMachine.getSnapshot();
    socket.send(JSON.stringify({ type: 'snapshot', payload: initial }));

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        if (msg.type === 'ping') {
          socket.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
          return;
        }
        if (msg.type === 'focus') {
          void this.dispatchFocus({
            workspaceId: typeof msg.workspaceId === 'string' ? msg.workspaceId : null,
            terminalId: typeof msg.terminalId === 'string' ? msg.terminalId : null
          }).then((result) => {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(JSON.stringify({ type: 'focus.result', payload: result }));
            }
          });
          return;
        }
        if (msg.type === 'demo.control') {
          const result = this.handleDemoControl(msg);
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'demo.status', payload: result }));
          }
        }
      } catch {
        // Ignore malformed client frames cleanly
      }
    });
  }

  private async dispatchFocus(req: FocusRequest): Promise<FocusResult> {
    if (this.onFocusRequest) {
      return this.onFocusRequest(req);
    }
    return {
      focused: false,
      via: 'none',
      reason: '当前为独立浏览器模式，请在 Orca 伴生插件中使用一键跳回终端'
    };
  }

  private handleDemoControl(body: Record<string, unknown>): Record<string, unknown> {
    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'approve' && typeof body.agentId === 'string') {
      this.stateMachine.resolveGate(body.agentId, 'working', Date.now(), '已在画布中放行审批');
      return { ok: true, action, demo: this.demoRunner?.getStatus() ?? null };
    }

    if (!this.demoRunner) {
      return { ok: false, reason: '当前未运行演示剧本模式' };
    }

    switch (action) {
      case 'pause':
        this.demoRunner.pause();
        break;
      case 'resume':
        this.demoRunner.resume();
        break;
      case 'restart':
        this.demoRunner.restart();
        break;
      case 'setAgents':
        if (body.count === 5 || body.count === 10) {
          this.demoRunner.setAgentCount(body.count);
        }
        break;
      default:
        return { ok: false, reason: `未知演示控制指令：${action}` };
    }

    return { ok: true, action, demo: this.demoRunner.getStatus() };
  }

  private broadcastSnapshot(snapshot: CollabSnapshot): void {
    const payload = JSON.stringify({ type: 'snapshot', payload: snapshot });
    if (this.wss) {
      for (const client of this.wss.clients) {
        if (client.readyState === WebSocket.OPEN) {
          try {
            client.send(payload);
          } catch {
            // Ignore dropped socket
          }
        }
      }
    }

    if (this.sseClients.size > 0) {
      const sseFrame = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
      for (const res of this.sseClients) {
        try {
          res.write(sseFrame);
        } catch {
          this.sseClients.delete(res);
        }
      }
    }
  }
}
