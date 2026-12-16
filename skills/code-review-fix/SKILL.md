---
name: code-review-fix
description: 当完成前后端代码编写，需要执行确定性预检、两阶段独立视角 Code Review（先审契约符合度，再审代码质量与安全）以及有界防回归自动修复时触发。Use after implementing frontend or backend code changes to run deterministic pre-flight gates, two-stage isolated Code Review, and bounded anti-regression auto-fix.
---

# 两阶段独立 Code Review 与有界自动修复（`code-review-fix`）

> 融合 `obra/superpowers` 两阶段评审纪律、`addyosmani/agent-skills` 生产质量红线与 *All Code Is Slop* 倒金字塔硬护栏。
> **输出语言要求**：所有检视报告（`.ai-local/review-report.md`）、修复摘要、人工确认提示与复盘建议，**必须使用自然流畅的简体中文，结论先行**（仅专业术语、代码符号与文件路径保留英文）。

---

## 输入契约（执行前先收集）

1. **目标变更**：`git diff`（包含暂存与未暂存改动；若用户指定了分支/提交范围，则以指定范围为准）。
2. **Layer 1 团队画像**：读取 `.ai-local/project-profile.md`（若不存在，先快速探测构建/类型/Lint/测试命令，并提示用户后续运行 `adapt-project`）。
3. **契约基准（可选）**：若存在 `.ai-local/mini-spec.md` 或 `.ai-local/prd.md`，一并加载用于 Stage A 契约符合度审查。
4. **按需加载 Layer 2 清单与深度指南**（遵循 `knowledge/INDEX.md` 智能路由，禁止全量塞入无关技术栈；优先通过 MCP 工具 `read_asset` 或 `spec-harness read <path>` 加载）：
   - 始终加载：`knowledge/review-checklists/common-contract.md`
   - 若 diff 涉及前端（`.tsx`/`.jsx`/`.vue`/前端 `.ts`）：加载 `knowledge/review-checklists/frontend-react-vue.md`（必要时按需查阅 `knowledge/frontend/react-best-practices.md`、`vue-best-practices.md` 或 `typescript-strict.md`）
   - 若 diff 涉及后端（`.py`/`.java`/后端 `.ts`）：加载 `knowledge/review-checklists/backend-python-java-nestjs.md`（涉及安全/事务/接口契约时，按需查阅 `knowledge/fullstack/security-owasp-baseline.md`、`database-transactions.md`、`api-contract-design.md`）

---

## 4 阶段状态机

### 阶段 1：确定性硬护栏预检（Pre-flight Deterministic Gate）

1. 运行 `spec-harness check .`（或 MCP 工具 `run_anti_cheat_check`）检查是否存在逃生舱、跳过测试或吞异常。
2. 按 `project-profile.md` 执行改动对应模块的 **TypeCheck + Lint + 单元测试**。
3. **规则**：硬护栏不通过则直接先修基础错误并重跑，**不把低级编译/类型/作弊问题带入 AI 评审阶段**。

---

### 阶段 2：两阶段独立视角 Code Review（Two-Stage Isolated Review）

1. **上下文隔离（防止“自己夸自己”）**：
   - 若当前宿主支持派发子 Agent，**必须启动干净上下文的 Reviewer 子 Agent** 执行本阶段；
   - 若不支持子 Agent，显式切换为严格审查视角，**禁止引用编码时的口头假设**，只依据代码行号和真实调用链评审。
2. **两阶段递进审查（借鉴 `superpowers`）**：
   - **Stage A — 规约与契约符合度审查（Spec Compliance）**：先核对是否遗漏需求/验收标准、前后端接口字段/错误码/权限边界是否与 `mini-spec.md` 一致、是否存在多余的“加戏代码”。
   - **Stage B — 工程质量与安全深度审查（Code Quality & Security）**：仅在 Stage A 明确后，按筛选后的 Layer 2 清单深查副作用竞态、认证越权、事务并发、N+1 性能与框架雷区。
3. **冲突与增量边界仲裁**：
   - 风格/命名/目录问题无条件服从 Layer 1，禁止对此提意见。
   - 仅审查本次 `git diff` 增量及其直接影响面；老代码历史隐患仅写入 `范围外历史隐患（Out-of-Scope）`，不触发自动修改。
4. **强制结构化中文输出（写入 `.ai-local/review-report.md`）**：
   每条问题必须包含以下字段，**缺少精确文件路径、行号或触发证据的猜测一律无效**：
   ```markdown
   - [CR-01] [Blocker | Major | Nit] `path/to/file.ext:行号`
     - 所属阶段：Stage A（契约符合度）| Stage B（代码质量与安全）
     - 违背条目：<清单类别 / 条目>
     - 证据与影响：<用中文说明具体调用链、触发条件或业务影响>
     - 最小修复方案：<仅解决根因的最小改动建议>
   ```
5. **退出判断**：若无任何 `Blocker` 或 `Major`，直接进入**阶段 4**。

---

### 阶段 3：有界自动修复循环（Bounded Auto-Fix Loop）

#### 3.1 修复范围过滤
- **自动修复**：仅处理 `Blocker` 和 `Major`。
- **绝不自动修改**：`Nit`（仅展示给人类决定）与 `Out-of-Scope`（历史老代码隐患）。

#### 3.2 高危变更人工门禁（执行修复前必检）
若某条问题的修复方案涉及以下 4 类操作之一，**禁止自动落盘**，标记为 `[需人工确认]` 并跳过，汇总到最终报告请人类拍板：
1. 修改数据库 Schema 或生成/改动 Migration；
2. 变更对外已约定的 API 契约（路径、字段、错误码语义）；
3. 新增、升级或移除第三方依赖包；
4. 修改全局认证（AuthN）、授权（AuthZ）或安全中间件核心逻辑。

#### 3.3 6 道防回归与反作弊铁律（单条逐一执行）
进入修复前先记下工作区基线状态。**严禁把多条问题混在一起大改**，按 `Blocker -> Major` 顺序逐条执行：
1. **先查引用（Caller Audit）**：修改任何共享函数、组件 Props、DTO 或字段前，先全仓检索引用，确认所有调用方不受破坏。
2. **先复现再修（Red-Before-Green）**：修复 `Blocker` 级逻辑/边界 Bug 前，必须先编写或补充能稳定触发该 Bug 的失败测试（跑出真实失败日志），再改业务代码使其变绿。
3. **最小改动（Minimal Diff）**：只修根因，绝不顺手重构无关代码。
4. **硬护栏双检**：每修完一条，立即运行 `spec-harness check . --strict-radius`（反作弊扫描 + 爆炸半径门禁）以及项目 TypeCheck / Lint / 测试。
5. **回归即回滚**：若某条修复导致**原本通过的测试失败**，且 1 次修正后仍未全绿，**立即回滚该条改动**并标记为 `[需人工确认]`，绝不在坏改动上叠补丁。
6. **增量独立复审**：本轮所有可自动修复项完成后，再次由隔离视角的 Reviewer 复核修复产生的增量 diff，只拷问两件事：
   - 这是修了**根因**，还是加了个 `if`/默认值把问题藏起来了？
   - 有没有顺带破坏调用方或前后端契约？

#### 3.4 三重熔断条件（任一触发即立刻停止循环）
- **轮次熔断**：自动修复循环最多 **2 轮**。
- **停滞熔断**：同一 `CR-ID` 连续 2 轮未能解决。
- **爆炸半径熔断**：单次修复导致非测试代码改动超过 **80 行** 或波及超过 **4 个无关文件**，立即停止并请人类介入。

---

### 阶段 4：中文证据交付与复利沉淀（Verification Before Completion）

1. **最终交付摘要（结论先行，禁止口头宣称“已修复”）**：
   - **修复结论**：本轮共自动修复了哪些 `Blocker`/`Major`（附 `CR-ID`、改动文件与新增测试名）；
   - **验证硬证据**：贴出最后一轮 `spec-harness check`、TypeCheck、Lint、单元测试的**真实命令与通过摘要**（若涉及前端 UI/交互变更，附带浏览器/Playwright 无报错验证结果）；
   - **待人工确认项**：`[需人工确认]`、熔断项、`Nit` 建议列表与 `Out-of-Scope` 历史隐患。
2. **复利沉淀引导（每次只问 1 条最有价值的）**：
   - 从本轮抓出的真实问题中挑出 1 条最有共性的，用中文询问用户：
     > “本次发现的 `<问题简述>` 是否值得沉淀？建议方式：**[下沉为项目 Lint/类型规则（推荐） / 追加到 Layer 2 清单 / 记入避坑案例库]**。如需沉淀，可直接触发 `compound-retro`。”
