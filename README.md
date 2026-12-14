<p align="center">
  <img src="./assets/hero-banner.jpg" alt="spec-harness banner" width="100%" />
</p>

<h1 align="center">spec-harness</h1>

<p align="center">
  <strong>把你的产品经验、前后端规范与 Code Review 纪律，沉淀成跨模型、零拷贝、软硬护栏结合的个人/团队 AI 工程底座</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=node.js&logoColor=white" alt="Node.js >= 18" />
  <img src="https://img.shields.io/badge/Dependencies-Zero-38BDF8?style=flat-square" alt="Zero Dependencies" />
  <img src="https://img.shields.io/badge/Standard-AGENTS.md%20%2B%20SKILL.md%20%2B%20MCP-818CF8?style=flat-square" alt="Open Standards" />
  <img src="https://img.shields.io/badge/Stack-React%20%7C%20Vue%20%7C%20Python%20%7C%20Java%20%7C%20NestJS-0F172A?style=flat-square" alt="Full Stack" />
</p>

---

## 一句话看懂：它解决什么问题？

用 AI 写代码时，每个全栈工程师都会遇到这 4 个痛点——**`spec-harness` 就是为了一次性根治它们**：

| 没有 `spec-harness` 时的痛点 | 用了 `spec-harness` 之后 |
| :--- | :--- |
| 换一个模型或新开一个会话，规范全忘光，又要从头教一遍 | **本机只存 1 份，安装 1 次**，Claude Code / Codex / Cursor / Antigravity / Grok 全自动发现 |
| 进一个有老规范的新项目组，个人习惯和团队风格天天打架 | **三层正交防冲突**：风格无条件服从团队（Layer 1），安全与质量底线自己坚守（Layer 2） |
| AI 修 Bug 越修越多，还会偷加 `as any` / `.skip` 自我感觉良好 | **硬护栏物理拦截**：反作弊 Diff 扫描 + 爆炸半径熔断 + 本地 `pre-commit` 钩子 + 两阶段隔离 CR |
| 每次踩完坑就结束了，经验没有变成长期复利资产 | **复利闭环**：每次 Review 抓出的真问题，优先下沉为 Lint/脚本规则，下一次 AI 直接更强 |

---

## 全景架构（3 秒看懂怎么工作）

<p align="center">
  <img src="./assets/architecture.svg" alt="spec-harness 全景架构图" width="100%" />
</p>

> **关键设计**：`spec-harness` 永远只存在你本机的一个固定目录，**绝不往每个业务项目里复制代码**。业务项目里只产生项目专属的 `.ai-local/`（自动写入 `.git/info/exclude`，`git status` 100% 干净）。

---

## 全栈研发闭环（每一步干什么）

<p align="center">
  <img src="./assets/workflow.svg" alt="spec-harness 全栈研发闭环流程图" width="100%" />
</p>

---

## 傻瓜式 3 步上手

### 第 1 步：全局安装（本机只需执行 1 次，任意目录可用）

```bash
# 方式 A（推荐，任何目录一行直接装）：
npx github:zhaoyinger623/spec-harness install
```

<details>
<summary>方式 B：如果你已经把本仓库 git clone 到了本地</summary>

```bash
cd /path/to/spec-harness
npm link                 # 注册全局命令 spec-harness
spec-harness install     # 将 6 大技能软链至 Claude / Codex / Cursor / .agents 全局目录
spec-harness doctor      # 一键自检所有 Agent 工具的技能发现状态
```

</details>

### 第 2 步：在任意业务项目中无痕开启

```bash
cd /path/to/your-business-repo
spec-harness init .          # 建立本地隐身目录 .ai-local/（零拷贝、不改 .gitignore）
spec-harness hook install .  # （可选）开启本地 pre-commit 反作弊硬护栏
```

### 第 3 步：直接用中文和你的 Coding Agent 对话

Agent 启动时已经自动加载了全部 6 个全局技能，按场景直接说话即可：

| 你的场景 | 直接对 AI 说 | 自动产出的文件 / 效果 |
| :--- | :--- | :--- |
| **首次进入新项目** | `帮我运行 adapt-project 扫描当前项目` | 生成 `.ai-local/project-profile.md`（提取团队规范与测试命令） |
| **有模糊产品想法** | `我想做 XX 功能，按 product-design 先反问我再出方案` | 澄清反问 → 输出 `.ai-local/prd.md` + `.ai-local/mini-spec.md` |
| **写核心业务逻辑** | `按 tdd-fullstack 技能红绿重构实现这个接口` | 先跑失败测试（Red）→ 最小实现（Green）→ 绿灯整理 |
| **遇到棘手 Bug** | `按 systematic-debugging 技能先定位根因再修` | 禁止盲改，跨端边界追踪 + 单变量验证 + 3 次失败熔断 |
| **编码完做 CR + 自修** | `按 code-review-fix 技能做两阶段评审和有界修复` | 预检 → 隔离两阶段 CR → 仅修 `Blocker/Major` → 附硬证据交付 |
| **做完需求复盘沉淀** | `按 compound-retro 技能复盘这次踩坑` | 提炼高复利规则，优先下沉为 Lint/脚本，其次更新知识库 |

---

## 进阶：接入桌面端 / IDE 的本地 MCP & 推广给团队

<details>
<summary>1. 在 Claude Desktop / Cursor / Antigravity 中接入本地 MCP Server（按需检索不撑爆上下文）</summary>

将 `spec-harness install` 输出的 JSON 粘贴进客户端 MCP 配置即可启用 5 个中英双语工具（`list_assets`、`read_asset`、`search_knowledge`、`run_anti_cheat_check`、`run_blast_radius_check`）：

```json
{
  "mcpServers": {
    "spec-harness": {
      "command": "node",
      "args": ["/你的本地路径/spec-harness/bin/spec-harness.mjs", "mcp"]
    }
  }
}
```

</details>

<details>
<summary>2. 常用 CLI 命令速查</summary>

```bash
spec-harness doctor                         # 自检本机所有 Agent 工具的全局发现状态
spec-harness check .                        # 手动执行反作弊 Diff 扫描
spec-harness check . --strict-radius        # 反作弊扫描 + 爆炸半径熔断（默认 80 行 / 4 文件）
spec-harness export-team /path/to/team-repo # 导出团队可提交版本（不覆盖团队已有 AGENTS.md）
spec-harness uninstall                      # 卸载全局软链（不删除源码）
```

</details>

<details>
<summary>3. 查看完整仓库目录结构</summary>

```text
spec-harness/
├── assets/                                    # README 视觉图与架构图（Banner + SVG）
├── AGENTS.md                                  # 跨模型全局规范入口（中文输出 + 三层仲裁）
├── bin/spec-harness.mjs                       # 零依赖 Node.js CLI
├── mcp/server.mjs                             # 本地 MCP stdio 服务（5 个中英双语工具）
├── skills/                                    # 6 个开放标准 SKILL.md 技能
│   ├── adapt-project/SKILL.md
│   ├── product-design/SKILL.md
│   ├── tdd-fullstack/SKILL.md
│   ├── systematic-debugging/SKILL.md
│   ├── code-review-fix/SKILL.md
│   └── compound-retro/SKILL.md
├── rules/                                     # 可复用的确定性硬护栏配置片段
│   ├── eslint-guardrails.mjs                  # React / Vue / TS ESLint 强约束片段
│   ├── ruff-guardrails.toml                   # Python Ruff 强约束片段
│   └── claude-hooks.example.json              # Claude Code 自动拦截 Hook 模板
├── knowledge/
│   ├── product-principles/product-framework.md
│   ├── review-checklists/
│   │   ├── common-contract.md
│   │   ├── frontend-react-vue.md
│   │   └── backend-python-java-nestjs.md
│   └── lessons-learned/README.md
├── templates/
│   ├── project-profile.template.md
│   ├── prd.template.md
│   └── mini-spec.template.md
└── scripts/
    ├── anti-cheat-diff-check.sh               # 反作弊 Diff 扫描脚本
    ├── blast-radius-check.sh                  # 爆炸半径熔断检查脚本
    └── attach-to-repo.sh                      # 兼容旧版脚本挂载方式
```

</details>

---

## 致谢与借鉴

本项目深度吸收了社区与一线工程团队的成熟开源实践：
- **Lauren Tan (`@poteto`)** — *All Code Is Slop (Except Mine)*（信任倒金字塔与环境治理思想）
- **`obra/superpowers`**（TDD 铁律、系统化排障、两阶段 Code Review）
- **`EveryInc/compound-engineering-plugin`**（复利工程闭环）
- **`addyosmani/agent-skills`** & **`mattpocock/skills`**（生产级前端与 TypeScript 工程纪律）
- **Anthropic `Agent Skills` & OpenAI `AGENTS.md`**（跨模型开放标准协议）
