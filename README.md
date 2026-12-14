# FleetCanvas

**Turn concurrent [Orca](https://github.com/stablyai/orca) AI agents from terminal tabs into a live Figma-style multiplayer collaboration canvas — see who is editing what, catch multi-worktree file collisions instantly, and jump straight to any blocked terminal in one click.**

[简体中文](./README.zh-CN.md) | English

---

## Interactive 30-Second Preview

![FleetCanvas demo: 5 AI teammates coding concurrently, a red collision arc firing on src/auth/middleware.ts, approval hands raising in the Needs-You island](docs/demo.gif)

*Watch 5 AI teammates code concurrently across 4 Git worktrees → two agents touch `src/auth/middleware.ts` and trigger a pulsing red collision arc → approval hands raise in the "Needs You" floating island → tests turn green.*

Try the built-in interactive 30-second simulation right now with one command (no Orca installation required):

```bash
npx fleetcanvas --demo
```

---

## Why FleetCanvas?

Running 4–10 coding agents in parallel across Orca worktrees creates three immediate blind spots:

1. **Spatial blindness** — Terminal tabs hide which repository module each agent is modifying right now.
2. **Silent worktree collisions** — Two worktrees editing the same file collide only when it's too late at rebase/merge time.
3. **Hidden approval bottlenecks** — An agent waiting on tool/command confirmation sits buried in a background pane.

FleetCanvas brings **Figma-style multiplayer presence** to multi-agent engineering:

- **Live Multiplayer Cursors**: Every active agent (Claude Code, Codex, Antigravity, Gemini, Subagents) appears as a color-coded cursor with avatar, model badge, breathing status halo (`working` / `waiting` / `blocked` / `done`), and live action bubble (`正在改 auth.ts (+38 -12)`).
- **Real-Time Multi-Worktree Collision Detection**: Polls active Git worktrees every 2 seconds, resolves canonical repo roots, and draws a **pulsing crimson warning arc + conflict file capsule** between colliding agents.
- **"Needs Your Decision" Floating Island**: Surfaces every `waiting` / `blocked` agent (and unbound Orca orchestration gates) in the top-right island with one-click camera focus — and direct jump back to the Orca terminal (`workspace.open` / `terminal.focus`) when running with the **Orca Companion Plugin**.
- **Dual-Mode (Web Canvas + Orca Companion Plugin)**: Wide-screen browser canvas (`web/`) paired with a lightweight Manifest v2 right-sidebar radar plugin (`orca-plugin/`, self-contained release bundle in `release/orca-plugin/`) that shares the exact same local bridge (`bridge/`).
- **100% Open Source, Loopback-Only & Zero Telemetry**: Strictly binds loopback (`127.0.0.1` / `localhost` / `::1`) in v0.1.0, enforces same-origin Host/Origin validation (no wildcard CORS) and per-session token auth on control endpoints, read-only by default, zero tracking, zero paywalls.

---

## Architecture

```mermaid
flowchart LR
    subgraph Orca["Orca Host & Local Worktrees"]
        T1A["Tier 1A: Plugin Host API v1<br/>workspace.list / agents.list / events / tool hooks"]
        T1B["Tier 1B: Orca CLI --json<br/>status / worktree ps / orchestration gates"]
        T1C["Tier 1C: Worktree Git Scanner<br/>git status --porcelain & diff --numstat (2s)"]
    end

    subgraph Bridge["bridge/ (Anti-Corruption Layer)"]
        ZOD["Zod .passthrough() Adapters<br/>graceful degradation"]
        SM["Collab State Machine<br/>Presence · Cursor · Conflict · Gate"]
        SRV["Local HTTP / WebSocket / SSE<br/>127.0.0.1:4321"]
    end

    subgraph Clients["Dual Surfaces"]
        WEB["web/ Wide-Screen Canvas<br/>React 19 · React Flow · Framer Motion"]
        PLUG["orca-plugin/ Right-Sidebar Radar<br/>Manifest v2 · Sandboxed UI · One-Click Open"]
    end

    T1A --> ZOD
    T1B --> ZOD
    T1C --> ZOD
    ZOD --> SM
    SM --> SRV
    SRV -->|"WebSocket / SSE"| WEB
    SM -->|"plugin.request / post"| PLUG
```

---

## Quick Start

### 1. Instant Interactive Demo (No Orca Required)

Run the built-in 30-second multi-agent simulation (5 agents → file collision → approval gate → green tests):

```bash
npx fleetcanvas --demo
```

Then open `http://127.0.0.1:4321` in your browser.

### 2. Connect to Local Orca (`--watch` mode)

Watch real Orca workspaces, active agents, and Git worktrees on your machine:

```bash
npx fleetcanvas --watch --port 4321
```

> **Feature Boundary (`--watch` vs. Companion Plugin):** Standalone `npx fleetcanvas --watch` runs in read-only monitoring mode over Orca CLI `--json` and local Git scanning; clicking an agent or gate focuses the canvas camera. **One-click jump back to the Orca desktop terminal (`terminal.focus` / `workspace.open`) is only available in Orca Companion Plugin mode**, where Orca's Host API v1 is active.

### 3. Local Development (Monorepo)

```bash
pnpm install
pnpm build

# Start bridge in demo mode (serves built web canvas + WS/SSE)
pnpm --filter fleetcanvas start -- --demo --port 4321

# Or run Vite HMR frontend alongside bridge (dev scripts allow local Vite origin)
pnpm --filter fleetcanvas dev:demo
pnpm --filter @fleetcanvas/web dev
```

### 4. Orca Companion Plugin (`orca-plugin/` & `release/orca-plugin/`)

Install identity in Orca catalog: `jackzigen.fleetcanvas` (manifest `id: "fleetcanvas"`, Manifest v2, `trusted-worker` + isolated `sandboxed-ui` sidebar panel, self-contained catalog directory `release/orca-plugin`).

To load locally in Orca Desktop:

```bash
pnpm build
orca plugin dev load ./orca-plugin
```

> **First-Time Permission Review:** On first load, Orca prompts you to review and approve the plugin's declared capabilities (`workspace:read`, `workspace:write` for terminal focus, `agent:read`, `settings:own`) and observational hooks (`agent.tool.before` / `agent.tool.after`). Approve the prompt in Orca to activate the sidebar radar and live bridge.

> **Catalog / Store Distribution:** Orca catalog installs pin the committed subdirectory `release/orca-plugin/` (containing `orca-plugin.json`, `panel.html`, unminified `dist/worker.mjs`, bundled `web/` canvas assets, `LICENSE`, and `THIRD_PARTY_LICENSES.txt`).

---

## Packages

| Package | Path | Description |
| :--- | :--- | :--- |
| `fleetcanvas` | [`bridge/`](./bridge) | Data anti-corruption adapters (Host API / CLI / Git scan), Collab State Machine, HTTP/WS/SSE server, and CLI (`--demo` / `--watch`) |
| `@fleetcanvas/web` | [`web/`](./web) | Figma-style bright multiplayer canvas built with React 19, Tailwind CSS, `@xyflow/react`, and `framer-motion` |
| `@fleetcanvas/orca-plugin` | [`orca-plugin/`](./orca-plugin) | Orca Manifest v2 companion plugin (`trusted-worker` + narrow right-sidebar radar + one-click canvas launcher) |

---

## Roadmap

- [x] **MVP (Days 1–5)**
  - [x] Three-tier anti-corruption bridge (`Host API v1` + `Orca CLI --json` + `Git Worktree` 2s collision scanner)
  - [x] Deterministic state machine (`Presence` / `Cursor` / `Conflict` / `Gate`) with Zod `.passthrough()` resilience
  - [x] Bright Figma-style wide-screen canvas with animated cursors, red conflict arcs, and "Needs You" floating island
  - [x] 30-second built-in `--demo` sandbox script (5-agent & 10-agent stress modes)
  - [x] Orca Manifest v2 companion plugin (right-sidebar radar + `agent.tool.before/after` hooks + one-click terminal jump)
- [ ] **V1.1 — Spectator Mode & Verification Badges**
  - [ ] Read-only sanitized LAN / tunnel spectator link for live team viewing
  - [ ] Native test verification badge hooks for `redgreen` / `agy-guard`
  - [ ] Static interactive demo deployment + 15s showcase GIF
- [ ] **V2 — Human + Agent Multiplayer**
  - [ ] Orca `teammate-view` & multi-host federation fleet view

---

## License

[MIT](./LICENSE)
