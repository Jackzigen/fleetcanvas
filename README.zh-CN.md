# FleetCanvas（Orca 多人协作画布）

**把 [Orca](https://github.com/stablyai/orca) 的并发多 Agent 从「一堆黑框终端标签」变成「Figma 风格的多人实时协作作战图」——一眼看清谁在改哪、谁和谁撞文件了、谁正举手等你拍板，一键跳回对应终端。**

简体中文 | [English](./README.md)

---

## 30 秒交互演示

![FleetCanvas 演示：5 个 AI 同事并行开发，src/auth/middleware.ts 触发红色撞车告警线，审批举手浮现至「待我拍板」浮岛](docs/demo.gif)

*5 个 AI 同事在 4 个 Git Worktree 上并行开发 → 两位同事同时修改 `src/auth/middleware.ts` 瞬间拉出红色脉冲撞车告警线 → 审批举手浮现至右上角「待我拍板」浮岛 → 放行后测试全绿。*

无需安装 Orca，一行命令立刻在本地体验 30 秒高密度剧本：

```bash
npx fleetcanvas --demo
```

---

## 解决什么痛点？

同时开 4~10 个 AI Agent 在 Orca 多 Worktree 并发写代码时，最痛的 3 件事：

1. **看不见全局空间分布** —— 切来切去全是终端标签，不知道每个 Agent 此时趴在哪个目录、改了哪些文件。
2. **多 Worktree 静默撞车** —— 两个分支同时改同一个核心文件，往往等到 merge/rebase 才发现改爆了。
3. **审批卡死被淹没** —— 某个 Agent 等你放行命令或方案，默默卡在后台标签里浪费时间。

FleetCanvas 采用 **亮色 Figma 多人协作画风** 解决以上问题：

- **多人实时光标与气泡**：每个活跃 Agent（Claude Code / Codex / Antigravity / Gemini / 子代理）都是带专属色光标、头像、模型徽章、呼吸状态光环（`working` 绿 / `waiting` 黄 / `blocked` 红黄闪 / `done` 灰绿）与实时中文动作气泡（如 `正在改 auth.ts (+38 -12)`）的「在线同事」。
- **多 Worktree 文件碰撞红警弧线**：后台每 2 秒自动比对同一 Git 仓库下所有活跃 Worktree 的修改文件集合，一旦交集非空，直接在冲突双方的光标之间拉出 **红色脉冲警告弧线 + 冲突文件名胶囊**，悬停查看完整文件清单。
- **「待我拍板」浮岛 + 一键跳回终端**：任何 Agent 进入 `waiting / blocked`（或 Orca 编排门控待确认）时自动浮现到右上角浮岛；点击定位画布镜头，在 **Orca 伴生插件模式**下还可一键通过 Host API（`terminal.focus` / `workspace.open`）直接跳回对应终端。
- **C + D 双栖形态**：浏览器宽屏画布（`web/`）+ 极薄 Orca 右侧边栏伴生插件（`orca-plugin/`，商店自包含发布目录位于 `release/orca-plugin/`），共享同一套本地 Bridge（`bridge/`）。
- **纯开源 · 零遥测 · 本机同源安全**：v0.1.0 严格限制绑定回环地址（`127.0.0.1` / `localhost` / `::1`），默认仅同源访问（无通配 CORS）并校验 `Host` / `Origin` 与控制接口会话令牌，默认只读、不上传任何用户代码或指标、无付费墙。

---

## 系统架构

```mermaid
flowchart LR
    subgraph Orca["Orca 宿主与本地 Worktree"]
        T1A["Tier 1A: Plugin Host API v1<br/>workspace.list / agents.list / events / tool hooks"]
        T1B["Tier 1B: Orca CLI --json<br/>status / worktree ps / orchestration gates"]
        T1C["Tier 1C: Worktree Git 实时扫描<br/>git status --porcelain & diff --numstat (2s)"]
    end

    subgraph Bridge["bridge/ 数据防腐层"]
        ZOD["Zod .passthrough() 宽容校验<br/>缺字段自动降级不崩溃"]
        SM["协作状态机<br/>Presence · Cursor · Conflict · Gate"]
        SRV["本地 HTTP / WebSocket / SSE<br/>127.0.0.1:4321"]
    end

    subgraph Clients["C+D 双端视图"]
        WEB["web/ 宽屏多人协作画布<br/>React 19 · React Flow · Framer Motion"]
        PLUG["orca-plugin/ 右侧边栏窄雷达<br/>Manifest v2 · 隔离帧 · 一键打开大屏"]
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

## 快速上手

### 1. 一键运行 30 秒演示剧本（无需安装 Orca）

```bash
npx fleetcanvas --demo
```

启动后在浏览器打开 `http://127.0.0.1:4321`，即可看到 5 个 AI 同事并行开发 → 触发文件碰撞 → 审批放行 → 测试全绿的完整流程，并支持在界面中交互点击放行或切换 10 同事压测。

### 2. 接入本机真实 Orca（`--watch` 模式）

```bash
npx fleetcanvas --watch --port 4321
```

> **功能边界说明（独立 `--watch` vs. 伴生插件模式）：** 独立 CLI `--watch` 模式通过 `orca --json` 与本地 Git 扫描进行只读监控，点击同事卡片或待拍板项可平滑定位画布镜头；**一键跳回 Orca 桌面端终端（`terminal.focus` / `workspace.open`）仅在安装并启用 Orca 伴生插件后可用**。

### 3. 本地开发（Monorepo）

```bash
pnpm install
pnpm build

# 启动 Bridge 演示模式（直接托管构建好的宽屏前端 + WS/SSE）
pnpm --filter fleetcanvas start -- --demo --port 4321

# 或同时开启 Vite 热更新前端开发（开发脚本已显式放行本地 Vite Origin）
pnpm --filter fleetcanvas dev:demo
pnpm --filter @fleetcanvas/web dev
```

### 4. 安装 Orca 伴生插件（`orca-plugin/` 与 `release/orca-plugin/`）

商店安装标识：`jackzigen.fleetcanvas`（manifest `id: "fleetcanvas"`，Manifest v2，`trusted-worker` + 右侧边栏 `sandboxed-ui` 雷达面板，目录/商店发布路径 `release/orca-plugin`）。

本地开发加载到 Orca Desktop：

```bash
pnpm build
orca plugin dev load ./orca-plugin
```

> **首次加载授权提示：** 首次执行 `orca plugin dev load` 时，Orca 会弹出权限审阅确认框（声明的 `workspace:read`、`workspace:write`、`agent:read`、`settings:own` 及只读观察钩子 `agent.tool.before/after`），需在 Orca 中确认授权后才会激活侧边栏雷达与本地桥接服务。

> **商店/目录发布包：** Orca 目录安装指向 Git 已提交的自包含目录 `release/orca-plugin/`（内含 `orca-plugin.json`、`panel.html`、未压缩可读 `dist/worker.mjs`、已构建的 `web/` 宽屏画布资源、`LICENSE` 及 `THIRD_PARTY_LICENSES.txt`）。

---

## 包结构

| 包名 | 路径 | 职责 |
| :--- | :--- | :--- |
| `fleetcanvas` | [`bridge/`](./bridge) | 三层数据防腐适配器（Host API / CLI / Git 扫描）、协作状态机、本地 HTTP/WS/SSE 服务与 `npx` CLI |
| `@fleetcanvas/web` | [`web/`](./web) | 亮色 Figma 风格宽屏画布（React 19 + Tailwind + `@xyflow/react` + `framer-motion`） |
| `@fleetcanvas/orca-plugin` | [`orca-plugin/`](./orca-plugin) | Orca Manifest v2 伴生插件（右侧栏在线同事雷达 + 碰撞预警条 + 一键拉起宽屏画布） |

---

## 路线图

- [x] **MVP（Day 1–5）**
  - [x] 三层防腐桥接层（Host API v1 + Orca CLI `--json` + Git Worktree 2 秒碰撞检测）
  - [x] 协作状态机（Presence / Cursor / Conflict / Gate）+ Zod `.passthrough()` 降级护栏 + 全量单测
  - [x] 亮色 Figma 风宽屏画布（自动布局卡片、平滑漂移光标、碰撞红弧线、「待我拍板」浮岛）
  - [x] 内置 30 秒 `--demo` 剧本（支持 5/10 Agent 模式与交互放行）
  - [x] Orca Manifest v2 伴生插件（`agent.tool.before/after` 实时钩子 + 窄侧栏雷达）
- [ ] **V1.1 — 围观链接与验证红绿灯**
  - [ ] 脱敏只读局域网/公网围观分享模式
  - [ ] 联动 `redgreen` / `agy-guard` 测试与守卫状态徽章
  - [ ] 在线静态体验页 + 15 秒高清演示动图
- [ ] **V2 — 真人 + 多 Agent 混合协作**
  - [ ] 接入 Orca `teammate-view` 与跨机联邦集群视图

---

## 开源协议

[MIT](./LICENSE)
