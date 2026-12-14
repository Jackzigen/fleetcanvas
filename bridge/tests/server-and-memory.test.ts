import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import {
  CollabStateMachine,
  DemoScriptRunner,
  FleetBridgeServer,
  type CollabSnapshot
} from '../src/index.js';

const servers: FleetBridgeServer[] = [];

afterEach(async () => {
  while (servers.length > 0) {
    const s = servers.pop();
    if (s) await s.stop();
  }
});

describe('FleetBridgeServer — HTTP / WebSocket / SSE 实时推送与内存稳定性', () => {
  it('启动 --demo 服务，HTTP/WS/SSE 均能实时收到 5 Agent 协作快照与控制响应', async () => {
    const sm = new CollabStateMachine({ mode: 'demo' });
    const runner = new DemoScriptRunner(sm, { agentCount: 5, tickMs: 1000, loop: true });
    runner.restart();

    const server = new FleetBridgeServer({
      stateMachine: sm,
      port: 0, // Ephemeral port for zero collision
      staticDir: null,
      demoRunner: runner,
      onFocusRequest: async (req) => ({
        focused: Boolean(req.workspaceId),
        via: 'workspace.open'
      })
    });
    servers.push(server);
    const bound = await server.start();

    // 1. HTTP health + snapshot
    const healthRes = await fetch(`${bound.url}/api/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as { ok: boolean; mode: string };
    expect(health.ok).toBe(true);
    expect(health.mode).toBe('demo');

    const snapRes = await fetch(`${bound.url}/api/snapshot`);
    const snap = (await snapRes.json()) as CollabSnapshot;
    expect(snap.workspaces.length).toBe(4);
    expect(snap.agents.length).toBe(4);

    // 2. WebSocket receives initial snapshot & subsequent live collision broadcast
    const wsMessages: Array<{ type: string; payload?: CollabSnapshot }> = [];
    const ws = new WebSocket(`ws://127.0.0.1:${bound.port}/ws`);

    await new Promise<void>((resolve, reject) => {
      ws.once('error', reject);
      ws.on('message', (data) => {
        wsMessages.push(JSON.parse(data.toString('utf8')));
        if (wsMessages.length === 1) {
          // Advance demo to collision step (t=6s) -> triggers broadcast!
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
    const reader = sseRes.body?.getReader();
    const firstChunk = await reader?.read();
    const sseText = new TextDecoder().decode(firstChunk?.value);
    expect(sseText).toContain('event: snapshot');
    expect(sseText).toContain('acme-platform');
    sseController.abort();

    // 4. Focus endpoint forwards to callback
    const focusRes = await fetch(`${bound.url}/api/focus`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: 'wt-auth', terminalId: 'term-auth-1' })
    });
    const focusJson = (await focusRes.json()) as { focused: boolean; via: string };
    expect(focusJson).toEqual({ focused: true, via: 'workspace.open' });

    runner.stop();
  });

  it('10 Agent 并发高密度压测（10 轮 30 秒剧本）缓冲区严格有界且无内存泄漏', () => {
    const sm = new CollabStateMachine({ mode: 'demo', maxActivities: 80 });
    const runner = new DemoScriptRunner(sm, { agentCount: 10, loop: true });
    let now = 1_700_000_000_000;

    // Warm up 1 cycle so JIT & baseline objects settle
    runner.restart(now);
    for (let i = 0; i < 60; i += 1) {
      runner.tick(0.5, (now += 500));
    }

    const heapBefore = process.memoryUsage().heapUsed;

    // Run 10 full 30-second cycles (600 ticks, 10 agents, 3 simultaneous conflicts per cycle)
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
    // Heap growth across 600 state transitions must stay tightly bounded (< 25 MB without forced GC)
    expect(deltaMb).toBeLessThan(25);
  });
});
