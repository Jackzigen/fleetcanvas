# FleetCanvas

**Turn concurrent [Orca](https://github.com/stablyai/orca) AI agents from terminal tabs into a live Figma-style multiplayer collaboration canvas — see who is editing what, catch multi-worktree file collisions instantly, and jump straight to any blocked terminal in one click.**

[简体中文](./README.zh-CN.md) | English

---

## Demo (15s Preview)

> **[15s 16:9 Demo GIF / Video Placeholder — `docs/assets/fleetcanvas-demo.gif`]**
>
> *5 AI teammates coding concurrently across 4 Git worktrees → two agents touch `src/auth/middleware.ts` and trigger a pulsing red collision arc → approval hand raises in the "Needs You" floating island → tests turn green.*
>
> Try the interactive 30-second built-in simulation right now with one command:
> ```bash
> npx fleetcanvas --demo
> ```

---

## Why FleetCanvas?

Running 4–10 coding agents in parallel across Orca worktrees creates three immediate blind spots:

1. **Spatial blindness** — Terminal tabs hide which repository module each agent is modifying right now.
2. **Silent worktree collisions** — Two worktrees editing the same file collide only when it's too late at rebase/merge time.
3. **Hidden approval bottlenecks** — An agent waiting on tool/command confirmation sits buried in a background pane.

FleetCanvas brings **Figma-style multiplayer presence** to multi-agent engineering:

- **Live Multiplayer Cursors**: Every active agent (Claude Code, Codex, Antigravity, Gemini, Subagents) appears as a color-coded cursor with avatar, model badge, breathing status halo (`working` / `waiting` / `blocked` / `done`), and live action bubble (`正在改 auth.ts (+38 -12)`).
- **Real-Time Multi-Worktree Collision Detection**: Polls active Git worktrees every 2 seconds, resolves canonical repo roots, and draws a **pulsing crimson warning arc + conflict file capsule** between colliding agents.
- **"Needs Your Decision" Floating Island**: Surfaces every `waiting` / `blocked` agent in the top-right island with one-click camera focus and direct jump back to the Orca terminal (`workspace.open` / `terminal.focus`).
- **Dual-Mode (Web Canvas + Orca Companion Plugin)**: Wide-screen browser canvas (`web/`) paired with a lightweight Manifest v2 right-sidebar radar plugin (`orca-plugin/`) that shares the exact same local bridge (`bridge/`).
- **100% Open Source & Zero Telemetry**: Strictly local (`127.0.0.1`), read-only by default, zero tracking, zero paywalls.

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

### 3. Local Development (Monorepo)

```bash
pnpm install
pnpm build

# Start bridge in demo mode (serves built web canvas + WS/SSE)
pnpm --filter fleetcanvas start -- --demo --port 4321

# Or run Vite HMR frontend alongside bridge
pnpm --filter fleetcanvas dev:demo
pnpm --filter @fleetcanvas/web dev
```

### 4. Orca Companion Plugin (`orca-plugin/`)

Install identity in Orca catalog: `jackzigen.fleetcanvas` (manifest `id: "fleetcanvas"`, Manifest v2, `trusted-worker` + isolated `sandboxed-ui` sidebar panel).

To load locally in Orca Desktop:

```bash
pnpm build
orca plugin dev load ./orca-plugin
```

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
