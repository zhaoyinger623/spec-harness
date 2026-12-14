# spec-harness

**spec-harness** 是一套**跨模型、跨项目、软硬约束结合、可复利演进**的 AI 全栈软件工程方法论与确定性护栏底座（Spec-Driven Development + Harness Engineering + Compound Engineering）。

> **核心理念**：Skill（软约束）负责教 AI 怎么思考与走流程；Git Hooks、Agent Hooks、Lint 规则包与确定性脚本（硬约束）负责物理拦截 AI 偷懒、作弊与回归。**本机只存 1 份，安装 1 次，所有 Coding Agent 在任意项目自动发现，零重复拷贝。**

---

## 一、软硬双轮架构

| 层次 | 组件载体 | 约束类型 | 核心作用 |
| :--- | :--- | :--- | :--- |
| **物理提交门禁** | `spec-harness hook install`（本地 `pre-commit`） | **硬约束** | 提交前强制跑反作弊 Diff 扫描，不污染团队仓库 |
| **Agent 自动拦截** | `rules/claude-hooks.example.json` | **硬约束** | AI 准备结束本轮前，由客户端确定性自动触发校验 |
| **静态分析规则包** | `rules/eslint-guardrails.mjs`、`rules/ruff-guardrails.toml` | **硬约束** | 将高频 CR 踩坑下沉为机器报错（信任倒金字塔） |
| **确定性检测脚本** | `scripts/anti-cheat-diff-check.sh`、`scripts/blast-radius-check.sh` | **硬约束** | 拦截逃生舱/跳过测试/吞异常，以及改动超阈值爆炸半径熔断 |
| **技能与经验库** | `AGENTS.md` + 6 大 `SKILL.md` + `knowledge/` + 本地 MCP | **软约束** | 产品反问设计、三层防冲突适配、TDD、系统排障、两阶段 CR、复利沉淀 |

---

## 二、傻瓜式 3 步上手（无需记住路径）

### 第 1 步：一键全局安装（本机只需执行 1 次）

**方式 A（推荐，任何目录直接一行安装）：**
```bash
npx github:zhaoyinger623/spec-harness install
```

**方式 B（如果你已经 `git clone` 到本地）：**
```bash
cd /path/to/spec-harness
npm link                 # 注册全局命令 spec-harness（之后任意目录可用）
spec-harness install     # 自动软链全部 6 个技能到 Claude/Codex/Cursor/.agents 全局目录
spec-harness doctor      # 自检本机所有 Agent 工具的技能发现状态
```

### 第 2 步：（可选）接入桌面端 / IDE 的本地 MCP 服务
如果你使用 Claude Desktop、Cursor、Antigravity 等支持 MCP 的客户端，将 `spec-harness install` 输出的 JSON 粘贴进 MCP 配置即可按需检索知识库与调用确定性检查工具（支持中英双语触发）。

### 第 3 步：在任意业务项目中无痕使用（零源码拷贝）
```bash
cd /path/to/any-business-repo
spec-harness init .          # 仅创建 .ai-local/ 并写入 .git/info/exclude，git status 保持干净
spec-harness hook install .  # （可选）为该仓库安装本地 pre-commit 反作弊硬护栏
```

接下来直接用自然中文和你的任意 Coding Agent 对话即可：
1. **首次进新项目**：`帮我运行 adapt-project 扫描当前项目`
2. **做产品方案**：`我想做 XX 功能，请按 product-design 技能先反问我再出方案`
3. **TDD 开发核心逻辑**：`请按 tdd-fullstack 技能红绿重构实现这个接口`
4. **遇到疑难 Bug**：`请按 systematic-debugging 技能先定位根因再修复`
5. **编码完成后 CR + 自动修复**：`请按 code-review-fix 技能对当前改动执行两阶段评审与有界修复`
6. **任务结束复利沉淀**：`请按 compound-retro 技能复盘这次踩坑并沉淀`

---

## 三、全生命周期 6 大技能

| 技能 | 定位 | 借鉴与核心机制 |
| :--- | :--- | :--- |
| `adapt-project` | 新项目侦察适配 | 扫描团队配置与风格生成 Layer 1 画像，确保个人规范与团队不打架 |
| `product-design` | 产品经验 → PRD & 契约 | 先反问 3~5 个关键边界问题 → 裁剪 MVP → 输出 `prd.md` + `mini-spec.md` |
| `tdd-fullstack` | 全栈红-绿-重构 | 借鉴 `obra/superpowers` 与 `mattpocock/skills`，先看测试红灯再写最小实现 |
| `systematic-debugging` | 系统化根因排障 | 借鉴 `obra/superpowers`，禁止盲猜乱改，跨端边界追踪 + 3 次失败架构熔断 |
| `code-review-fix` | 两阶段 CR + 有界自修 | 融合 `superpowers` 两阶段评审与 6 道防回归防线、3 重熔断、高危人工门禁 |
| `compound-retro` | 复利复盘沉淀 | 借鉴 `EveryInc/compound-engineering-plugin`，按倒金字塔将经验下沉为规则 |

---

## 四、目录结构

```text
spec-harness/
├── README.md                                  # 项目说明与上手指南
├── package.json                               # 零依赖 Node.js CLI 配置
├── AGENTS.md                                  # 跨模型全局规范入口（中文输出 + 三层仲裁）
├── bin/spec-harness.mjs                       # 一站式 CLI（install/doctor/init/hook/check/mcp/export-team）
├── mcp/server.mjs                             # 本地 MCP stdio 服务（5 个中英双语工具）
├── skills/                                    # 6 个开放标准 SKILL.md 技能
│   ├── adapt-project/SKILL.md
│   ├── product-design/SKILL.md
│   ├── tdd-fullstack/SKILL.md
│   ├── systematic-debugging/SKILL.md
│   ├── code-review-fix/SKILL.md
│   └── compound-retro/SKILL.md
├── rules/                                     # 可复用的确定性硬护栏配置片段
│   ├── eslint-guardrails.mjs                  # React / Vue / TS ESLint 规则片段
│   ├── ruff-guardrails.toml                   # Python Ruff 规则片段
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

---

## 五、推广给团队使用

当你个人跑通成熟后，一条命令即可将通用资产导出到目标团队仓库（自动保留团队原有 `AGENTS.md` 不覆盖）：
```bash
spec-harness export-team /path/to/team-repo
```

---

## 致谢与借鉴

本项目的工程方法论深度吸收了社区与一线工程团队的优秀实践：
- **Lauren Tan (`@poteto`)** — *All Code Is Slop (Except Mine)*（信任倒金字塔与环境治理思想）
- **`obra/superpowers`**（TDD 铁律、系统化排障、两阶段 Code Review）
- **`EveryInc/compound-engineering-plugin`**（复利工程闭环）
- **`addyosmani/agent-skills`** & **`mattpocock/skills`**（生产级前端与 TypeScript 工程纪律）
- **Anthropic `Agent Skills` & OpenAI `AGENTS.md`**（跨模型开放标准协议）
