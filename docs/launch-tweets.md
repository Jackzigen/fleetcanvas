# FleetCanvas 发推文案（双语）

## 中文版（即刻 / V2EX / 朋友圈）

---

把 Orca 的多 Agent 干活现场做成了「Figma 多人协作画布」🎨

每个 AI Agent 是一个带彩色光标的在线同事：正在改哪个文件，光标就滑到哪，气泡实时跳出「+42 -8」；两个 Agent 改了同一个文件，画布直接拉红色告警线；谁卡在等你审批，举手闪灯，点一下跳回它的终端。

只读、零侵入、不碰你的代码。三种用法：

▶ 30 秒内置演示（无需 Orca）：
npx fleetcanvas --demo

▶ 接真实 Orca：
npx fleetcanvas --watch

▶ Orca 插件：正在上架官方商店，装完后侧边栏有迷你雷达

GitHub: https://github.com/Jackzigen/fleetcanvas

为什么做这个：开 5 个 Agent 并发写代码，最怕两个分支同时改爆同一批文件、或者某个 Agent 偷偷卡住没人发现。把「谁在改哪、谁撞车了、谁在等你」画出来，比盯一排终端标签舒服太多。

#Orca #AIagents #开源

---

## 英文版（X / Twitter）

---

I turned Orca's multi-agent workspace into a Figma-style multiplayer canvas 🎨

Every AI agent is a collaborator with a live cursor — it drifts to whatever file it's editing, bubbles show "+42 -8" in real time. Two agents touching the same file? Red collision arc. Waiting on your approval? The avatar raises its hand, click to jump straight into its terminal.

Read-only, zero intrusion. Three ways to try:

▶ 30s built-in demo (no Orca needed):
npx fleetcanvas --demo

▶ Connect to real Orca:
npx fleetcanvas --watch

▶ Orca plugin: official store listing in review — sidebar radar included

GitHub: https://github.com/Jackzigen/fleetcanvas

Why I built it: running 5 agents in parallel, the scariest thing is two branches silently editing the same files, or an agent stuck on approval nobody notices. Making "who's editing what, who's colliding, who's waiting on you" visible beats staring at a row of terminal tabs.

#Orca #AIagents #opensource #buildinpublic

---

## 发布 checklist
- [ ] 录 15s GIF（bridge --demo 端口 14775，高能镜头 8-18s：碰撞红弧+审批举手+派单连线）
- [ ] GIF 压缩到 <10MB（推荐 ezgif.com 或 ffmpeg -i in.mp4 -vf "fps=12,scale=1280:-1" out.gif）
- [ ] 替换 README.md / README.zh-CN.md 里的占位（<!-- demo-gif --> 锚点）
- [ ] commit + push（README 变更，秒刷）
- [ ] X 帖子附 GIF + 英文文案 + repo 链接
- [ ] 即刻附 GIF + 中文文案
- [ ] （可选）Orca Discord / Reddit r/LocalLLaMA 跟帖
