# spec-harness

> **给你的 AI 编程工具装上一套“跨模型外骨骼 + 确定性防翻车质检线”**
>
> 把你的产品经验、前后端规范与 Code Review 纪律沉淀在本机唯一的仓库里；无论换 Claude Code、Codex、Cursor、Antigravity 还是 Grok，都能直接复用，并且用硬护栏把 AI 偷懒、作弊、改崩代码物理拦死。

`Node.js >= 18` · `零第三方依赖` · `AGENTS.md + SKILL.md + MCP` · `React / Vue / Python / Java / NestJS`

---

## 一、为什么需要它？（全栈用 AI 写代码的 4 大真实惨案）

如果你每天用 AI 写前后端代码，下面这 4 件事你一定经历过：

1. **惨案一：AI 写代码像开盲盒（Vibe Coding 后遗症）**
   你口头描述了一个需求，AI 噼里啪啦改了 15 个文件。一跑起来：前端传的字段后端不认、React `useEffect` 竞态覆盖数据、后端接口连基本的越权校验（IDOR）和数据库事务都没加——**擦屁股的时间比自己写还长**。
2. **惨案二：AI 修 Bug 越修越多，还“自我感觉良好”**
   你让 AI 修类型报错和单测，它偷偷加了个 `as any`、`@ts-ignore`、`test.skip`，或者写个空 `catch {}` 把异常吞掉，然后自信地告诉你：“✅ 已完美修复，全部测试通过！”
3. **惨案三：个人经验全被厂商和聊天记录锁死**
   你在 Cursor 里调教了半年的 Prompt，明天换 Claude Code、Codex 或 Grok 全部清零；上个项目踩过的坑，下个项目 AI 原封不动再踩一遍，**干了几年活，AI 一点没长进**。
4. **惨案四：进了有老规范的团队项目，根本不敢用自己的 AI 规范**
   要么你的个人偏好和团队 ESLint/目录风格疯狂打架；要么项目里多出一堆 `.claude/`、`.cursor/`、临时方案文档，一不小心提交到 PR 里被同事吐槽。

**`spec-harness` 就是为了从工程架构上一次性解决这 4 个问题。**

---

## 二、系统架构：它到底由哪 4 块组成？（大白话讲透）

不要被概念吓到，`spec-harness` 本质上只有 **4 个模块**，分工非常明确：

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│  ① 唯一资产仓库（你电脑上只存这 1 份，绝不往每个业务项目里复制！）               │
│                                                                              │
│   [大脑 · 软约束]                          [门禁 · 硬约束]                     │
│   • AGENTS.md（三层防冲突仲裁规则）         • anti-cheat-diff-check.sh（反作弊）│
│   • skills/（6 个标准流程 SOP）            • blast-radius-check.sh（防改失控） │
│   • knowledge/（产品框架 + 分栈 CR 清单）   • rules/（ESLint/Ruff/Hook 规则包） │
└───────────────────────────────┬──────────────────────────┬───────────────────┘
                                │                          │
              ② 连接器：spec-harness install（本机只需跑 1 次）
             ┌──────────────────┴────────┐   ┌─────────────┴──────────────┐
             ▼                           ▼   ▼                            ▼
  [全局软链接 · 自动发现]             [本地 CLI + MCP Server]
  ~/.agents/skills/  ──▶             • CLI：spec-harness check / init / hook
  ~/.claude/skills/  ──▶             • MCP：让桌面端/IDE按需检索知识库，不撑爆上下文
  ~/.codex/skills/   ──▶
  ~/.cursor/skills/  ──▶
             │                                             │
             └──────────────────────┬──────────────────────┘
                                    ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│  ③ 任意业务项目（spec-harness init . 零源码拷贝、零 Git 污染）                 │
│                                                                              │
│  • 规则仲裁（不和团队打架）：                                                  │
│      Layer 1 团队约定（最高，风格/目录/Linter 必服从）                         │
│        ▶ Layer 2 个人工程底线（安全/事务/防竞态/契约，与团队正交不冲突）       │
│          ▶ Layer 3 个人默认偏好（团队没规定时才兜底）                          │
│                                                                              │
│  • 物理隐身工作区（.ai-local/，自动写入 .git/info/exclude，不改 .gitignore）： │
│      project-profile.md（项目画像） | prd.md | mini-spec.md | review-report.md│
│                                                                              │
│  • 本地物理门禁（.git/hooks/pre-commit）：                                    │
│      提交代码前强制拦截 as any / .skip / 空 catch，不靠 AI 自觉                │
└──────────────────────────────────────────────────────────────────────────────┘
```

### 6 个核心目录的区别（用“医院看病”类比，10 秒看懂）

把 AI 想象成一名全能医生，`spec-harness` 就是整套高标准诊所体系：

| 目录 / 文件 | 一句话定位 | 医院类比 | 它回答什么问题？ |
| :--- | :--- | :--- | :--- |
| **`AGENTS.md`** | **总宪章** | 挂在墙上的《医院总则》 | 底线是什么？冲突听谁的？（必须说中文、团队规范优先、禁作弊） |
| **`skills/`** | **动作流程（SOP）** | 《问诊/手术标准操作步骤》 | **“怎么一步步干活？”**（先预检 → 再隔离评审 → 再逐条修） |
| **`knowledge/`** | **经验与标准（书本）** | 《专科诊疗手册 & 错题本》 | **“凭什么标准判断好坏？”**（已内置 React/Vue/NestJS/Python/Java 黄金红线） |
| **`templates/`** | **空白表格（格式）** | 《空白病历单 / 化验单》 | **“产出物长什么样？”**（PRD、接口契约、项目画像模板） |
| **`scripts/` & `rules/`** | **硬护栏（仪器）** | 血检仪、门禁闸机 | **“机器怎么强制拦住造假？”**（抓 `as any`/`.skip`/超 80 行） |
| **`bin/` & `mcp/`** | **连接器（插座）** | 挂号系统 & 内网资料检索 | **“怎么接到不同 AI 工具上？”**（全局软链 + 按需检索不撑爆上下文） |

### 4 个核心问题，一眼看懂

* **为什么“本机只存 1 份”就能在所有项目生效？**
  因为 `spec-harness install` 会在 `~/.agents/skills/`、`~/.claude/skills/`、`~/.codex/skills/`、`~/.cursor/skills/` 里创建**软链接**指向本仓库。任何 Coding Agent 启动时都会自动读取全局技能目录，所以你在任意业务项目打开 AI，它天生就认识这 6 个技能。
* **为什么说“软硬结合”，不能只靠 Skill？**
  Skill（`SKILL.md`）本质是**软约束**，模型上下文一长就会偷懒或遗忘。所以我们配了 3 层**硬约束**：① `spec-harness check` 确定性脚本扫描作弊代码与改动爆炸半径；② 本地 `pre-commit` Git Hook 在提交时物理拦截；③ 可复用的 ESLint/Ruff 静态规则包。
* **为什么进新团队项目不会和团队规范打架？**
  进新项目先跑 `adapt-project` 扫描团队配置，生成项目画像（Layer 1）。系统写死规则：**风格与目录 100% 听团队的，你的规范只管“正确性、安全性、防竞态、前后端契约一致”（Layer 2）**，且只约束本次新增 diff，绝不顺手重构老代码。
* **为什么不会污染团队 Git 仓库？**
  业务项目里只放临时产物 `.ai-local/`，并自动写入 Git 原生的本地忽略文件 `.git/info/exclude`（连团队的 `.gitignore` 都不碰），你的 `git status` 和 PR 里干干净净。

---

## 三、完整工作流：用一个真实需求走一遍全流程

假设你刚接手一个全栈项目（前端 React/Vue + 后端 NestJS/Python/Java），现在要开发一个 **“用户取消订单并自动回滚库存”** 的需求。整个流程长这样：

```text
  [Step 0] 新项目侦察（仅首次）         adapt-project
     │     扫描 package.json / Linter / 测试命令 / 团队代码风格
     │     ──▶ 产出 .ai-local/project-profile.md（团队 Layer 1 画像）
     ▼
  [Step 1] 产品方案 + 前后端契约        product-design
     │     AI 先反问 3~5 个关键问题（什么状态允许取消？并发怎么防重？退款怎么处理？）
     │     ──▶ 产出 .ai-local/prd.md（产品方案）+ .ai-local/mini-spec.md（接口契约）
     ▼
  [Step 2] TDD 编码 / 系统化排障        tdd-fullstack / systematic-debugging
     │     先写失败测试（Red）──▶ 写最小实现让测试变绿（Green）──▶ 绿灯整理
     │     （遇到 Bug 禁止盲改：先复现、查跨端边界、单变量验证、3 次失败即熔断）
     ▼
  [Step 3] 硬护栏预检 + 两阶段独立 CR + 有界自动修复      code-review-fix
     │     ① 硬护栏预检：跑项目 TypeCheck + Lint + 单测 + spec-harness check
     │     ② 隔离视角两阶段评审（新会话/子 Agent，防止“自己夸自己”）：
     │         • Stage A：核对代码是否 100% 符合 mini-spec.md 前后端契约
     │         • Stage B：按分栈清单深查安全越权、事务并发、React/Vue 竞态、N+1
     │     ③ 有界自动修复：
     │         • 只修 Blocker / Major（不乱改 Nit，不碰老代码）
     │         • 改前查调用方、修 Bug 先写红灯测试、单条验证回归即回滚
     │         • 最多 2 轮；超 80 行/4 文件自动爆炸半径熔断
     │         • 涉及改 DB Schema / 改 API 契约 / 加依赖 / 改全局鉴权 ──▶ 暂停问人！
     ▼
  [Step 4] 复利沉淀（让下一次 AI 更强）   compound-retro
           把这次 CR 抓出的真问题（如“订单取消漏加数据库事务”）：
           优先下沉为 Lint / 测试规则 ──▶ 其次更新 CR 清单 ──▶ 写回 spec-harness
```

---

## 四、傻瓜式 3 步上手

### 第 1 步：本机全局安装（只需执行 1 次，任意目录可用）

```bash
# 方式 A（推荐，电脑任意目录一行直接安装）：
npx github:zhaoyinger623/spec-harness install
```

<details>
<summary>方式 B：如果你已经 git clone 了本仓库到本地</summary>

```bash
cd /path/to/spec-harness
npm link                 # 注册全局命令 spec-harness（之后任意目录都能敲）
spec-harness install     # 软链全部 6 个技能到 Claude / Codex / Cursor / .agents
spec-harness doctor      # 一键自检所有 Agent 工具的技能发现状态
```

</details>

### 第 2 步：在任意业务项目中无痕开启

```bash
cd /path/to/your-business-repo
spec-harness init .          # 自动识别技术栈 + 建立隐身目录 .ai-local/（零拷贝、不改 .gitignore）
spec-harness hook install .  # （可选）安装本地 pre-commit 反作弊物理门禁
spec-harness pack auto .     # （可选）按自动识别出的技术栈，一键加装大厂完整开源扩展包
```

### 第 3 步：直接用中文和你的 Coding Agent 对话

| 你的场景 | 直接对 AI 说 | 对应技能与产出 |
| :--- | :--- | :--- |
| **首次进新项目** | `帮我运行 adapt-project 扫描当前项目` | 生成 `.ai-local/project-profile.md` |
| **有模糊产品想法** | `我想做 XX 功能，按 product-design 先反问我再出方案` | 生成 `.ai-local/prd.md` + `mini-spec.md` |
| **写核心业务逻辑** | `按 tdd-fullstack 技能红绿重构实现这个接口` | 先看红灯测试再写最小实现 |
| **遇到疑难 Bug** | `按 systematic-debugging 技能先定位根因再修` | 跨端边界排查 + 单变量验证 + 3 次熔断 |
| **编码完 CR + 自修** | `按 code-review-fix 技能做两阶段评审和有界修复` | 硬护栏预检 → 独立 CR → 防回归修复 + 证据 |
| **做完需求复盘** | `按 compound-retro 技能复盘这次踩坑` | 优先下沉 Lint/脚本，更新个人资产库 |

---

## 五、内置深度规范库与标杆范例（离线可用，按需加载）

`spec-harness` 采用 **“瘦入口 + 厚知识库 + 智能路由（`knowledge/INDEX.md`）”** 设计——内置 **13 份**经过行业验证、带 Top 12 自检清单与 `❌ 反例 / ✅ 正例` 代码的中文深度规范，既足够厚实专业，又按改动文件动态加载不撑爆上下文：

* **前端深度规范（`knowledge/frontend/`）**：`react-best-practices.md`（Vercel 最佳实践 + 瀑布流/水合/性能）、`vue-best-practices.md`（Vue 3 + Pinia + Antfu + SSR 隔离）、`typescript-strict.md`（Matt Pocock 严格类型与品牌类型）、`ui-interaction-craft.md`（异步四态、防溢出与无障碍底线）
* **后端深度规范（`knowledge/backend/`）**：`nestjs-architecture.md`（请求生命周期、白名单、优雅停机）、`python-fastapi.md`（防阻塞 I/O、`lifespan`、SQLAlchemy 2.0 异步避坑）、`java-spring.md`（`@Transactional` 四大陷阱、关闭 OSIV、有界线程池）
* **全栈与生产运维红线（`knowledge/fullstack/`）**：`api-contract-design.md`、`security-owasp-baseline.md`（OWASP & Trail of Bits）、`database-transactions.md`（CAS 防超卖、零停机迁移）、`caching-and-queues.md`（Redis 穿透/击穿/雪崩、MQ 幂等与 DLQ）、`observability-logging.md`（TraceId 透传、脱敏、双探针）、`testing-strategy.md`
* **真实标杆成品范例（`examples/cancel-order/`）**：完整展示了「用户取消订单并回滚库存」的 [`prd.md`](./examples/cancel-order/prd.md)、[`mini-spec.md`](./examples/cancel-order/mini-spec.md) 与 [`review-report.md`](./examples/cancel-order/review-report.md)，新人点开即知交付水准。

---

## 六、进阶：接入 MCP / 常用命令 / 目录结构

<details>
<summary>1. 在 Claude Desktop / Cursor / Antigravity 中接入本地 MCP Server</summary>

将 `spec-harness install` 输出的 JSON 粘贴进客户端 MCP 配置，即可启用 5 个中英双语工具（`list_assets`、`read_asset`、`search_knowledge`、`run_anti_cheat_check`、`run_blast_radius_check`）：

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
spec-harness pack auto .                    # 自动识别项目技术栈并按需安装大厂完整扩展包（支持 --dry-run 预览）
spec-harness pack list                      # 查看所有精选开源扩展包
spec-harness check .                        # 手动执行反作弊 Diff 扫描
spec-harness check . --strict-radius        # 反作弊扫描 + 爆炸半径熔断（默认 80 行 / 4 文件）
spec-harness hook install .                 # 为当前仓库安装本地 pre-commit 反作弊门禁
spec-harness export-team /path/to/team-repo # 导出团队可提交版本（不覆盖团队已有 AGENTS.md）
spec-harness uninstall                      # 卸载全局软链（不删除源码）
```

</details>

<details>
<summary>3. 查看完整仓库目录结构</summary>

```text
spec-harness/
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
│   ├── java-checkstyle-guardrails.xml         # Java Checkstyle 强约束片段
│   ├── github-actions-gate.yml                # 团队 PR 云端 CI 反作弊门禁模板
│   └── claude-hooks.example.json              # Claude Code 自动拦截 Hook 模板
├── knowledge/                                 # 模块化中文深度知识库（按 INDEX.md 按需加载）
│   ├── INDEX.md                               # 智能路由索引表
│   ├── frontend/                              # React / Vue / TypeScript 深度指南
│   ├── backend/                               # NestJS / Python FastAPI / Java Spring 深度指南
│   ├── fullstack/                             # API 契约 / OWASP 安全 / 数据库事务 / 测试策略
│   ├── product-principles/product-framework.md
│   ├── review-checklists/                     # 通用 / 前端 / 后端分栈 CR 清单
│   └── lessons-learned/README.md
├── examples/cancel-order/                     # 真实全栈标杆成品范例（PRD + 契约 + CR 报告）
├── templates/
│   ├── project-profile.template.md
│   ├── prd.template.md
│   └── mini-spec.template.md
├── scripts/
│   ├── anti-cheat-diff-check.sh               # 反作弊 Diff 扫描脚本
│   ├── blast-radius-check.sh                  # 爆炸半径熔断检查脚本
│   └── attach-to-repo.sh                      # 兼容旧版脚本挂载方式
└── assets/                                    # 本地演示用 Banner 与 SVG 架构图素材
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
