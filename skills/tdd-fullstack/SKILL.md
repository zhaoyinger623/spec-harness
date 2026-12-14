---
name: tdd-fullstack
description: 当开发核心业务逻辑、修复杂 Bug 或实现前后端契约功能需要用测试驱动开发（TDD）保证质量时触发。严格遵循红-绿-重构循环。Use when implementing business logic, APIs, or bug fixes with Test-Driven Development (Red-Green-Refactor) across React/Vue and Python/Java/NestJS.
---

# 全栈测试驱动开发（`tdd-fullstack`）

> 借鉴自 `obra/superpowers` 的严格 TDD 纪律与 `mattpocock/skills` 的现代全栈测试实践。
> **输出语言要求**：所有计划说明、测试场景描述与验证摘要必须使用自然流畅的简体中文（结论先行）。

## 铁律

**没有先亲眼看到失败的测试，就不算有效的测试。**
如果测试一写出来就绿了，它要么测错了东西，要么在测原本就存在的行为，无法证明新代码有效。

---

## 红-绿-重构循环（Red → Green → Refactor）

### 1. RED — 先写最小失败测试
- 只针对当前一个明确行为（正常路径或单个关键边界/异常场景）编写测试。
- 立即执行测试命令，**确认测试失败且失败原因符合预期**（例如“函数未实现 / 返回值不符”，而不是语法报错）。
- 按技术栈选择合适测试层级：
  - **React / Vue**：Vitest / Jest + Testing Library（测用户可见行为与 Loading/Empty/Error/Success 四态，不测组件内部私有实现细节）。
  - **NestJS**：Jest + Supertest（测 DTO 校验、鉴权守卫、Service 事务边界与接口契约）。
  - **Python**：Pytest（测 Pydantic 校验、异步行为、异常与边界输入）。
  - **Java**：JUnit 5 + Mockito / Testcontainers（测业务规则、权限校验与 `@Transactional` 回滚行为）。

### 2. GREEN — 写刚好让测试通过的最小代码
- 严格遵守最小实现原则，**严禁过度设计**或顺手重构无关代码。
- 严禁硬编码假返回值、删减断言或使用 `.skip` 欺骗测试。
- 再次运行测试，确认目标测试及已有测试**全部通过**。

### 3. REFACTOR — 绿灯下安全整理
- 仅在所有测试全绿的前提下，消除明显重复逻辑、提炼清晰命名与类型定义。
- 每次整理后重跑测试与 `spec-harness check .` 确认无回归、无逃生舱。

---

## 完成前证据验证（Verification Before Completion）
宣称任务完成前，必须真实执行并展示以下 3 项输出：
1. 本轮新增测试的“先红后绿”真实执行结果；
2. 受影响模块的全量测试 + TypeCheck + Lint 退出码为 0；
3. `spec-harness check .` 反作弊检查通过。
