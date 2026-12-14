import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import http, { type IncomingMessage, type ServerResponse } from 'node:http';
import type { Duplex } from 'node:stream';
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
  allowedOrigins?: string[];
  sessionToken?: string;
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

const MAX_BODY_BYTES = 64 * 1024;
const MAX_WS_PAYLOAD_BYTES = 64 * 1024;
const MAX_WS_BUFFERED_BYTES = 1024 * 1024;
const MAX_SSE_BUFFERED_BYTES = 512 * 1024;

export function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return (
    normalized === '127.0.0.1' ||
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized === '[::1]'
  );
}

function normalizeLoopbackOrigin(rawOrigin: string): string | null {
  try {
    const parsed = new URL(rawOrigin);
    if (parsed.protocol !== 'http:') return null;
    if (!isLoopbackHost(parsed.hostname)) return null;
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

function formatHostForUrl(host: string): string {
  const trimmed = host.trim();
  if (trimmed === '::1') return '[::1]';
  return trimmed;
}

export function resolveDefaultWebDist(baseUrl: string = import.meta.url): string | null {
  try {
    const currentDir = path.dirname(fileURLToPath(baseUrl));
    const candidates = [
      // Published npm package (`bridge/dist/web`) or colocated web bundle
      path.resolve(currentDir, 'web'),
      // Self-contained Orca plugin bundle (`release/orca-plugin/dist/worker.mjs` -> `../web`)
      path.resolve(currentDir, '../web'),
      // Monorepo compiled bridge (`bridge/dist/server.js` -> `web/dist`)
      path.resolve(currentDir, '../../web/dist'),
      // Monorepo source (`bridge/src/server.ts` -> `web/dist`)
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

type JsonBodyReadResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; statusCode: number; error: string };

function readJsonBody(req: IncomingMessage): Promise<JsonBodyReadResult> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    let settled = false;

    const finish = (result: JsonBodyReadResult) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        finish({ ok: false, statusCode: 413, error: '请求体过大（上限 64 KB）' });
        req.resume();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8').trim();
        if (!text) {
          finish({ ok: true, data: {} });
          return;
        }
        const parsed: unknown = JSON.parse(text);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          finish({ ok: false, statusCode: 400, error: '请求体必须为 JSON 对象' });
          return;
        }
        finish({ ok: true, data: parsed as Record<string, unknown> });
      } catch {
        finish({ ok: false, statusCode: 400, error: '无法解析 JSON 请求体' });
      }
    });

    req.on('error', () => {
      finish({ ok: false, statusCode: 400, error: '读取请求体失败' });
    });
  });
}

function safeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

/**
 * Local HTTP + WebSocket (/ws) + SSE (/events) server for FleetCanvas.
 * Strictly enforces loopback-only binding in v0.1.0, Host/Origin validation (no wildcard CORS),
 * session-level token authorization on control endpoints, safe startup lifecycle, and bounded backpressure.
 */
export class FleetBridgeServer {
  public readonly sessionToken: string;

  private readonly stateMachine: CollabStateMachine;
  private readonly requestedPort: number;
  private readonly host: string;
  private readonly staticDir: string | null;
  private readonly extraAllowedOrigins: Set<string>;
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
    const requestedHost = (options.host ?? '127.0.0.1').trim();
    if (!isLoopbackHost(requestedHost)) {
      throw new Error(
        `v0.1.0 仅允许绑定本机回环地址（127.0.0.1 / localhost / ::1），拒绝监听：${requestedHost}`
      );
    }

    this.stateMachine = options.stateMachine;
    this.requestedPort = options.port ?? 4321;
    this.host = requestedHost === '[::1]' ? '::1' : requestedHost;
    this.staticDir =
      options.staticDir === undefined ? resolveDefaultWebDist() : options.staticDir;
    this.demoRunner = options.demoRunner ?? null;
    this.onFocusRequest = options.onFocusRequest;
    this.sessionToken = options.sessionToken ?? randomBytes(24).toString('hex');

    this.extraAllowedOrigins = new Set<string>();
    for (const raw of options.allowedOrigins ?? []) {
      const normalized = normalizeLoopbackOrigin(raw);
      if (normalized) {
        this.extraAllowedOrigins.add(normalized);
      }
    }
  }

  get url(): string {
    return `http://${formatHostForUrl(this.host)}:${this.actualPort || this.requestedPort}`;
  }

  get port(): number {
    return this.actualPort || this.requestedPort;
  }

  get clientCount(): number {
    return (this.wss?.clients.size ?? 0) + this.sseClients.size;
  }

  private getAllowedHosts(): Set<string> {
    const p = this.port;
    return new Set([`127.0.0.1:${p}`, `localhost:${p}`, `[::1]:${p}`]);
  }

  private isAllowedOrigin(originHeader: string): boolean {
    const normalized = originHeader.trim().toLowerCase();
    if (!normalized || normalized === 'null') return false;
    const p = this.port;
    if (
      normalized === `http://127.0.0.1:${p}` ||
      normalized === `http://localhost:${p}` ||
      normalized === `http://[::1]:${p}`
    ) {
      return true;
    }
    return this.extraAllowedOrigins.has(normalized);
  }

  private isValidHost(req: IncomingMessage): boolean {
    const rawHost = req.headers.host;
    if (typeof rawHost !== 'string' || !rawHost.trim()) return false;
    return this.getAllowedHosts().has(rawHost.trim().toLowerCase());
  }

  private checkRequestSecurity(req: IncomingMessage): { ok: true; allowedOrigin: string | null } | { ok: false; reason: string } {
    if (!this.isValidHost(req)) {
      return { ok: false, reason: '拒绝无效的 Host 请求头' };
    }

    const fetchSite = req.headers['sec-fetch-site'];
    if (typeof fetchSite === 'string' && fetchSite.toLowerCase() === 'cross-site') {
      return { ok: false, reason: '拒绝跨站请求（Sec-Fetch-Site: cross-site）' };
    }

    const originHeader = req.headers.origin;
    if (typeof originHeader === 'string') {
      if (!this.isAllowedOrigin(originHeader)) {
        return { ok: false, reason: `拒绝未授权来源：${originHeader}` };
      }
      return { ok: true, allowedOrigin: originHeader.trim() };
    }

    return { ok: true, allowedOrigin: null };
  }

  async start(): Promise<{ host: string; port: number; url: string }> {
    if (this.server) {
      return { host: this.host, port: this.port, url: this.url };
    }

    this.startedAt = Date.now();
    const httpServer = http.createServer((req, res) => {
      void this.handleHttpRequest(req, res).catch(() => {
        if (!res.headersSent) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ ok: false, error: '服务内部异常' }));
        } else if (!res.writableEnded) {
          res.end();
        }
      });
    });

    // Step 1: Wait for HTTP listen FIRST so EADDRINUSE never leaks WSS, state subscriptions, or timers
    try {
      await new Promise<void>((resolve, reject) => {
        const onError = (err: Error) => {
          httpServer.off('listening', onListening);
          reject(err);
        };
        const onListening = () => {
          httpServer.off('error', onError);
          const addr = httpServer.address();
          if (addr && typeof addr === 'object') {
            this.actualPort = addr.port;
          } else {
            this.actualPort = this.requestedPort;
          }
          resolve();
        };
        httpServer.once('error', onError);
        httpServer.once('listening', onListening);
        httpServer.listen(this.requestedPort, this.host);
      });
    } catch (error) {
      try {
        httpServer.close();
      } catch {
        // Ignore close errors on unbound server
      }
      this.server = null;
      this.actualPort = 0;
      throw error;
    }

    this.server = httpServer;
    httpServer.on('error', () => {
      // Keep runtime server errors handled instead of crashing the host worker process
    });

    // Step 2: Only after HTTP bound successfully, attach WSS (noServer), upgrade gate, subscriptions, and keepalive
    try {
      this.wss = new WebSocketServer({
        noServer: true,
        maxPayload: MAX_WS_PAYLOAD_BYTES
      });

      this.wss.on('error', () => {
        // Prevent unhandled WebSocketServer errors from crashing host process
      });

      httpServer.on('upgrade', (req, socket, head) => {
        this.handleWsUpgrade(req, socket, head);
      });

      this.unsubscribeState = this.stateMachine.subscribe((snapshot) => {
        this.broadcastSnapshot(snapshot);
      });

      this.keepaliveTimer = setInterval(() => {
        for (const res of this.sseClients) {
          if (res.writableEnded || res.destroyed) {
            this.sseClients.delete(res);
            continue;
          }
          try {
            res.write(': keepalive\n\n');
          } catch {
            this.sseClients.delete(res);
          }
        }
      }, 15_000);
      this.keepaliveTimer.unref?.();
    } catch (error) {
      await this.stop();
      throw error;
    }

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
    this.actualPort = 0;
  }

  private applySafeCorsHeaders(res: ServerResponse, allowedOrigin: string | null): void {
    res.setHeader('Vary', 'Origin');
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-FleetCanvas-Token');
    }
  }

  private sendJson(
    res: ServerResponse,
    statusCode: number,
    data: unknown,
    allowedOrigin: string | null = null
  ): void {
    this.applySafeCorsHeaders(res, allowedOrigin);
    res.statusCode = statusCode;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
  }

  private verifyControlAuth(req: IncomingMessage): { ok: true } | { ok: false; statusCode: number; error: string } {
    const contentType = req.headers['content-type'];
    if (typeof contentType !== 'string' || !contentType.toLowerCase().includes('application/json')) {
      return { ok: false, statusCode: 415, error: '控制接口仅接受 application/json 内容类型' };
    }
    const headerToken = req.headers['x-fleetcanvas-token'];
    const token = Array.isArray(headerToken) ? headerToken[0] : headerToken;
    if (typeof token !== 'string' || !safeTokenEquals(token, this.sessionToken)) {
      return { ok: false, statusCode: 401, error: '缺少或无效的会话授权令牌' };
    }
    return { ok: true };
  }

  private async handleHttpRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const security = this.checkRequestSecurity(req);
    if (!security.ok) {
      this.sendJson(res, 403, { ok: false, error: security.reason }, null);
      return;
    }

    const rawUrl = req.url ?? '/';
    let urlObj: URL;
    try {
      urlObj = new URL(rawUrl, `http://${formatHostForUrl(this.host)}:${this.port}`);
    } catch {
      this.sendJson(res, 400, { ok: false, error: '请求路径格式无效' }, security.allowedOrigin);
      return;
    }
    const pathname = urlObj.pathname;

    if (req.method === 'OPTIONS') {
      if (!security.allowedOrigin) {
        this.sendJson(res, 403, { ok: false, error: '拒绝未授权的预检来源' }, null);
        return;
      }
      this.applySafeCorsHeaders(res, security.allowedOrigin);
      res.statusCode = 204;
      res.end();
      return;
    }

    if (pathname === '/api/health' && req.method === 'GET') {
      const snapshot = this.stateMachine.getSnapshot();
      this.sendJson(
        res,
        200,
        {
          ok: true,
          mode: snapshot.mode,
          uptimeMs: Date.now() - this.startedAt,
          clients: this.clientCount,
          snapshotVersion: snapshot.version,
          demo: this.demoRunner?.getStatus() ?? null
        },
        security.allowedOrigin
      );
      return;
    }

    if (pathname === '/api/session' && req.method === 'GET') {
      this.sendJson(
        res,
        200,
        {
          ok: true,
          token: this.sessionToken
        },
        security.allowedOrigin
      );
      return;
    }

    if (pathname === '/api/snapshot' && req.method === 'GET') {
      this.sendJson(res, 200, this.stateMachine.getSnapshot(), security.allowedOrigin);
      return;
    }

    if (pathname === '/events' && req.method === 'GET') {
      this.handleSseConnection(req, res, security.allowedOrigin);
      return;
    }

    if (pathname === '/api/focus' && req.method === 'POST') {
      const auth = this.verifyControlAuth(req);
      if (!auth.ok) {
        this.sendJson(res, auth.statusCode, { ok: false, error: auth.error }, security.allowedOrigin);
        return;
      }
      const parsedBody = await readJsonBody(req);
      if (!parsedBody.ok) {
        this.sendJson(res, parsedBody.statusCode, { ok: false, error: parsedBody.error }, security.allowedOrigin);
        return;
      }
      const body = parsedBody.data;
      const result = await this.dispatchFocus({
        workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : null,
        terminalId: typeof body.terminalId === 'string' ? body.terminalId : null
      });
      this.sendJson(res, 200, result, security.allowedOrigin);
      return;
    }

    if (pathname === '/api/demo/control' && req.method === 'POST') {
      const auth = this.verifyControlAuth(req);
      if (!auth.ok) {
        this.sendJson(res, auth.statusCode, { ok: false, error: auth.error }, security.allowedOrigin);
        return;
      }
      const parsedBody = await readJsonBody(req);
      if (!parsedBody.ok) {
        this.sendJson(res, parsedBody.statusCode, { ok: false, error: parsedBody.error }, security.allowedOrigin);
        return;
      }
      const outcome = this.handleDemoControl(parsedBody.data);
      this.sendJson(res, outcome.statusCode, outcome.body, security.allowedOrigin);
      return;
    }

    // Serve built Web canvas if available
    if (this.staticDir && req.method === 'GET') {
      const served = this.tryServeStatic(pathname, res);
      if (served === 'served') return;
      if (served === 'bad-request') {
        this.sendJson(res, 400, { ok: false, error: '请求路径编码无效' }, security.allowedOrigin);
        return;
      }
    }

    // Fallback diagnostic landing page when web/dist is not yet built
    if (pathname === '/' && req.method === 'GET') {
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(
        `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><meta name="fleetcanvas-token" content="${this.sessionToken}"/><title>FleetCanvas Bridge</title></head>` +
          `<body style="font-family:system-ui,sans-serif;padding:32px;color:#0f172a;background:#f8fafc;">` +
          `<h1>FleetCanvas 本地桥接服务已就绪</h1>` +
          `<p>API 快照：<a href="/api/snapshot">/api/snapshot</a> · 实时流：<code>/ws</code> / <code>/events</code></p>` +
          `<p>如需打开完整 Figma 风画布，请先构建前端 <code>pnpm --filter @fleetcanvas/web build</code> 或运行 <code>pnpm --filter @fleetcanvas/web dev</code>。</p>` +
          `</body></html>`
      );
      return;
    }

    this.sendJson(res, 404, { ok: false, error: '未找到对应接口或资源' }, security.allowedOrigin);
  }

  private tryServeStatic(pathname: string, res: ServerResponse): 'served' | 'not-found' | 'bad-request' {
    if (!this.staticDir) return 'not-found';
    let decoded: string;
    try {
      decoded = decodeURIComponent(pathname);
    } catch {
      return 'bad-request';
    }
    if (decoded.includes('\0')) return 'bad-request';

    const relative = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
    const candidate = path.resolve(this.staticDir, relative);
    const rootWithSep = this.staticDir.endsWith(path.sep)
      ? this.staticDir
      : `${this.staticDir}${path.sep}`;

    if (candidate !== this.staticDir && !candidate.startsWith(rootWithSep)) {
      return 'not-found';
    }

    let target = candidate;
    try {
      if (!existsSync(target) || statSync(target).isDirectory()) {
        if (!path.extname(relative)) {
          target = path.join(this.staticDir, 'index.html');
        } else {
          return 'not-found';
        }
      }
      if (!existsSync(target) || !statSync(target).isFile()) {
        return 'not-found';
      }

      const ext = path.extname(target).toLowerCase();
      res.statusCode = 200;
      res.setHeader('Content-Type', MIME_TYPES[ext] ?? 'application/octet-stream');

      if (ext === '.html') {
        res.setHeader('Cache-Control', 'no-store');
        const html = readFileSync(target, 'utf8');
        const tokenMeta = `<meta name="fleetcanvas-token" content="${this.sessionToken}" />`;
        const injected = html.includes('</head>')
          ? html.replace('</head>', `  ${tokenMeta}\n  </head>`)
          : `${tokenMeta}${html}`;
        res.end(injected);
      } else {
        res.end(readFileSync(target));
      }
      return 'served';
    } catch {
      return 'not-found';
    }
  }

  private handleSseConnection(
    req: IncomingMessage,
    res: ServerResponse,
    allowedOrigin: string | null
  ): void {
    this.applySafeCorsHeaders(res, allowedOrigin);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    });

    this.sseClients.add(res);
    const initial = this.stateMachine.getSnapshot();
    try {
      res.write(`event: snapshot\ndata: ${JSON.stringify(initial)}\n\n`);
    } catch {
      this.sseClients.delete(res);
      return;
    }

    const cleanup = () => {
      this.sseClients.delete(res);
    };
    req.on('close', cleanup);
    res.on('error', cleanup);
  }

  private handleWsUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): void {
    const rejectUpgrade = (statusLine: string) => {
      try {
        socket.write(`HTTP/1.1 ${statusLine}\r\nConnection: close\r\n\r\n`);
      } catch {
        // Ignore broken pipe
      }
      socket.destroy();
    };

    if (!this.wss) {
      rejectUpgrade('503 Service Unavailable');
      return;
    }

    const security = this.checkRequestSecurity(req);
    if (!security.ok) {
      rejectUpgrade('403 Forbidden');
      return;
    }

    let urlObj: URL;
    try {
      urlObj = new URL(req.url ?? '/', `http://${formatHostForUrl(this.host)}:${this.port}`);
    } catch {
      rejectUpgrade('400 Bad Request');
      return;
    }

    if (urlObj.pathname !== '/ws') {
      rejectUpgrade('404 Not Found');
      return;
    }

    const queryToken = urlObj.searchParams.get('token');
    const authenticatedAtConnect =
      typeof queryToken === 'string' && safeTokenEquals(queryToken, this.sessionToken);

    this.wss.handleUpgrade(req, socket, head, (ws) => {
      this.handleWsConnection(ws, authenticatedAtConnect);
    });
  }

  private handleWsConnection(socket: WebSocket, authenticatedAtConnect: boolean): void {
    socket.on('error', () => {
      // Prevent unhandled socket error from crashing bridge
    });

    const initial = this.stateMachine.getSnapshot();
    try {
      socket.send(JSON.stringify({ type: 'snapshot', payload: initial }));
    } catch {
      return;
    }

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString('utf8')) as Record<string, unknown>;
        if (msg.type === 'ping') {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'pong', timestamp: Date.now() }));
          }
          return;
        }

        const msgToken = typeof msg.token === 'string' ? msg.token : null;
        const authorized =
          authenticatedAtConnect || (msgToken !== null && safeTokenEquals(msgToken, this.sessionToken));

        if (msg.type === 'focus') {
          if (!authorized) {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(
                JSON.stringify({
                  type: 'focus.result',
                  payload: { focused: false, via: 'none', reason: '缺少或无效的会话授权令牌' }
                })
              );
            }
            return;
          }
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
          if (!authorized) {
            if (socket.readyState === WebSocket.OPEN) {
              socket.send(
                JSON.stringify({
                  type: 'demo.status',
                  payload: { ok: false, reason: '缺少或无效的会话授权令牌' }
                })
              );
            }
            return;
          }
          const outcome = this.handleDemoControl(msg);
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ type: 'demo.status', payload: outcome.body }));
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

  private handleDemoControl(
    body: Record<string, unknown>
  ): { statusCode: number; body: Record<string, unknown> } {
    // Guard BEFORE ALL action branches (including `approve`) so real watch/plugin modes can never spoof approval state
    if (!this.demoRunner || this.stateMachine.getSnapshot().mode !== 'demo') {
      return {
        statusCode: 403,
        body: { ok: false, reason: '仅演示模式允许此操作' }
      };
    }

    const action = typeof body.action === 'string' ? body.action : '';

    if (action === 'approve' && typeof body.agentId === 'string') {
      this.stateMachine.resolveGate(body.agentId, 'working', Date.now(), '已在画布中放行审批');
      return {
        statusCode: 200,
        body: { ok: true, action, demo: this.demoRunner.getStatus() }
      };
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
        return {
          statusCode: 400,
          body: { ok: false, reason: `未知演示控制指令：${action}` }
        };
    }

    return {
      statusCode: 200,
      body: { ok: true, action, demo: this.demoRunner.getStatus() }
    };
  }

  private broadcastSnapshot(snapshot: CollabSnapshot): void {
    const payload = JSON.stringify({ type: 'snapshot', payload: snapshot });
    if (this.wss) {
      for (const client of this.wss.clients) {
        if (client.readyState !== WebSocket.OPEN) continue;
        // Backpressure guard: drop frame for slow consumers instead of growing unbounded buffers
        if (client.bufferedAmount > MAX_WS_BUFFERED_BYTES) {
          continue;
        }
        try {
          client.send(payload);
        } catch {
          // Ignore dropped socket
        }
      }
    }

    if (this.sseClients.size > 0) {
      const sseFrame = `event: snapshot\ndata: ${JSON.stringify(snapshot)}\n\n`;
      for (const res of this.sseClients) {
        if (res.writableEnded || res.destroyed) {
          this.sseClients.delete(res);
          continue;
        }
        if (res.writableLength > MAX_SSE_BUFFERED_BYTES) {
          continue;
        }
        try {
          res.write(sseFrame);
        } catch {
          this.sseClients.delete(res);
        }
      }
    }
  }
}
