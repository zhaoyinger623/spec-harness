# spec-harness — 全局工程规范入口（`AGENTS.md`）

> 本文件是跨模型、跨工具的全局工程指令入口，定义了在任意代码仓库中工作时必须遵守的**语言风格**、**三层冲突仲裁**、**确定性硬护栏**与**技能路由**。

---

## 1. 输出语言与阅读习惯铁律

- 所有面向人类的输出——包括但不限于 **PRD 产品方案、接口契约（mini-spec）、Code Review 检视报告、修复摘要、复盘提案与人工确认说明**——必须使用**自然流畅、符合中国人阅读习惯的简体中文**。
- **结论先行，条理清晰**：先给核心结论与动作清单，再展开技术细节与代码证据。
- 专业工程术语、代码符号、文件路径、命令与错误码保留英文原词（如 `Blocker`、`Minimal Diff`、`useEffect`、`@Transactional`、`IDOR`）。

---

## 2. 三层规范冲突仲裁规则（Precedence Model）

在任何项目中执行编码、重构或 Code Review 时，严格遵守以下优先级：

1. **Layer 1 — 团队/项目既有约定（最高优先级，必须服从）**
   - 来源：目标仓库自带的 `AGENTS.md` / `CLAUDE.md`、Linter/Formatter 配置、CI 脚本、现有同类模块代码，以及本地侦察生成的 `.ai-local/project-profile.md`。
   - 范围：命名风格、缩进格式、目录组织、框架/状态管理选型、Git Commit 规范。
   - **冲突处理**：当 Layer 1 与个人偏好（Layer 3）冲突时，**无条件服从 Layer 1**。

2. **Layer 2 — 工程质量底线（与团队风格正交，始终坚持）**
   - 范围：前后端契约一致性、认证与越权安全、事务与并发安全、副作用清理与防竞态、类型安全、可测试性、最小 Diff 原则。
   - **增量边界**：若团队历史老代码违背 Layer 2，**严禁顺手重构无关老代码**；严格将高质量标准约束在本次 `git diff` 增量范围内，历史隐患仅在报告中单独标注（`范围外历史隐患 / Out-of-Scope`）。

3. **Layer 3 — 个人默认偏好（兜底生效）**
   - 仅当团队没有明确约定、或新建完全独立的模块时启用。

---

## 3. 信任倒金字塔与确定性硬护栏

- **硬约束优先于口头承诺**：优先通过 TypeCheck、Linter、单元测试、`spec-harness check`（反作弊 + 爆炸半径门禁）与 Git/Agent Hooks 来证明正确性。**没有真实命令执行输出作为证据，禁止宣称“已完成”或“已修复”。**
- **禁止作弊式通过（Anti-Reward-Hacking）**：
  - 严禁通过删除/放宽已有测试断言、添加 `.skip` / `@Disabled` 来让测试变绿；
  - 严禁通过新增 `@ts-ignore`、`@ts-expect-error`、`as any`、`eslint-disable`、`# type: ignore`、`# noqa`、`@SuppressWarnings` 来掩盖类型或静态检查错误；
  - 严禁使用空 `catch` / 空 `except` 吞掉异常。
- **最小改动原则（Minimal Diff）**：只修改完成当前任务或修复当前问题所必需的代码；不引入未经批准的第三方依赖，不残留调试日志。

---

## 4. 全生命周期技能路由（Skills）

按需加载对应技能（渐进式披露，不要一次性将所有长文档塞入上下文）：

- **`adapt-project`** (`skills/adapt-project/SKILL.md`)：首次进入新项目，扫描仓库生成本地 `.ai-local/project-profile.md`（Layer 1 画像）。
- **`product-design`** (`skills/product-design/SKILL.md`)：从模糊想法出发，通过高信息密度反问产出 `.ai-local/prd.md` 与 `.ai-local/mini-spec.md`。
- **`tdd-fullstack`** (`skills/tdd-fullstack/SKILL.md`)：红-绿-重构全栈测试驱动开发（先看测试失败，再写最小实现，再绿灯重构）。
- **`systematic-debugging`** (`skills/systematic-debugging/SKILL.md`)：系统化根因排障（禁止盲改，先复现、查边界、单变量验证，3 次失败即质疑架构）。
- **`code-review-fix`** (`skills/code-review-fix/SKILL.md`)：确定性预检 → 两阶段独立 CR（先审契约符合度，再审质量安全）→ 有界防回归自动修复 → 证据交付。
- **`compound-retro`** (`skills/compound-retro/SKILL.md`)：任务结束复盘沉淀，按信任倒金字塔优先下沉为 Lint/脚本，其次更新知识库。

---

## 5. 高危变更人工门禁（Human-in-the-Loop）

任何涉及以下 4 类操作的变更，**禁止在自动修复流程中直接落盘**，必须暂停并用中文向人类展示方案等待确认：

1. 修改数据库 Schema 或生成/改动 Migration；
2. 变更对外已约定的 API 契约（路径、入参/出参结构、错误码语义）；
3. 新增、升级或移除第三方依赖包；
4. 修改全局认证（AuthN）、授权（AuthZ）或安全中间件核心逻辑。
