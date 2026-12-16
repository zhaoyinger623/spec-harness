# 全栈测试策略与防回归规范（`testing-strategy.md`）

> 适用范围：Vitest / Jest + Testing Library + Supertest + Pytest + JUnit 5 + Playwright。
> 核心原则：**测行为不测实现，先红后绿，用高信噪比测试锁死核心业务与防回归。**

---

## 1. 测试分层与投入配比

| 层级 | 测什么（高 ROI 重点） | 不应该测什么 |
| :--- | :--- | :--- |
| **单元测试（Unit）** | 纯业务规则、状态机流转、金额/权限计算、边界条件与工具函数 | 第三方库本身的行为、毫无逻辑的 getter/setter |
| **集成/接口测试（Integration）** | **全栈最高性价比**：Controller → Guard 鉴权 → DTO 校验 → Service 事务 → 真实/内存 DB | 把所有内部 Service 全部 Mock 掉（测了个寂寞） |
| **端到端测试（E2E / Playwright）** | 3~5 条核心赚钱主链路（登录、核心下单/提交、关键支付/取消闭环）+ 控制台零报错 | 把所有表单字段校验都堆进慢吞吞的 E2E |

---

## 2. 测行为，不测内部实现细节

* **前端（Testing Library）**：按用户视角查询（`getByRole`、`getByLabelText`、`getByText`），验证用户点按钮后页面出现的提示与状态；**禁止断言组件内部 state 变量名或私有方法调用次数**（一重构测试全红）。
* **后端**：验证接口真实 HTTP 状态码、响应 DTO 结构、数据库最终落盘状态与越权拦截，而不是把 Repository Mock 死只测 `expect(repo.save).toHaveBeenCalled()`。

---

## 3. Mock 克制原则

* **只 Mock 外部不可控边界**：第三方支付网关、短信/邮件服务、系统时钟（`vi.useFakeTimers`）、随机数。
* **尽量不 Mock 自己的数据库事务逻辑**：SQL 拼接错误、唯一索引冲突、事务回滚失效，只有靠真实 SQLite/Postgres/Testcontainers 集成测试才能抓出来。

---

## 4. 防回归与反作弊铁律

1. **修 Bug 必补复现测试**：每个 `Blocker` 级线上或 CR Bug 修复前，必须先写一个**能稳定跑红（Red）**的复现测试，再修代码使其变绿（Green）。
2. **禁止篡改标尺**：严禁为了测试变绿而删减已有断言、放宽预期、加 `.skip`/`@Disabled` 或写死假返回值（由 `spec-harness check` 物理拦截）。
3. **测试隔离与确定性**：每个用例独立造数、独立清理，严禁依赖用例执行顺序或依赖外部不稳定网络导致偶发失败（Flaky Test）。
