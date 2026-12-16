# Code Review 检视与有界修复报告（标杆范例）

> 对应契约：`examples/cancel-order/mini-spec.md`
> 执行技能：`code-review-fix`（隔离上下文两阶段评审 + 有界防回归自修）

---

## 一、最终结论（结论先行）

- **本轮评审共发现 3 项问题**：`Blocker` 2 项、`Major` 1 项、`Nit` 0 项。
- **自动修复状态**：2 项 `Blocker` + 1 项 `Major` **已全部完成根因修复并补齐防回归测试**（共 1 轮循环，未触发爆炸半径或高危人工门禁）。
- **确定性硬护栏结果**：TypeCheck / Lint / 单元测试 / `spec-harness check --strict-radius` **全部通过（退出码 0）**。

---

## 二、两阶段检视问题明细（修复前）

- **[CR-01] [Blocker]** `backend/src/orders/orders.service.ts:58`
  - **所属阶段**：Stage B（代码质量与安全 — 数据一致性与并发）
  - **违背条目**：`knowledge/fullstack/database-transactions.md` / 并发状态机防竞态
  - **证据与影响**：代码先 `findOneBy({ id })` 读出 `status === 'PENDING'`，再分别执行 `save()` 和回滚库存，且未包在事务中。两次并发取消请求会同时通过校验，导致库存被重复加回两次。
  - **最小修复方案**：改用 `dataSource.transaction` 包裹，先执行带 `WHERE id = :id AND user_id = :userId AND status = 'PENDING'` 的原子条件更新，校验 `affected === 1` 后再回滚库存。

- **[CR-02] [Blocker]** `backend/src/orders/orders.service.ts:52`
  - **所属阶段**：Stage A（契约符合度）& Stage B（安全红线 — 防 IDOR 越权）
  - **违背条目**：`knowledge/fullstack/security-owasp-baseline.md` / 防水平越权
  - **证据与影响**：`cancelOrder(orderId)` 未校验 `order.userId === currentUser.id`，任意登录用户修改 URL 中的 `orderId` 即可取消他人订单。
  - **最小修复方案**：将 `currentUser.id` 传入 Service，区分订单不存在（`404`）与非本人订单（`403 ORDER_FORBIDDEN`）。

- **[CR-03] [Major]** `frontend/src/components/CancelOrderModal.tsx:41`
  - **所属阶段**：Stage A（契约符合度 — 异常边界）
  - **违背条目**：`knowledge/frontend/react-best-practices.md` / 交互四态与状态同步
  - **证据与影响**：接口返回 `409 ORDER_STATE_CONFLICT` 时只弹了通用报错文案，未按 `mini-spec.md` 要求自动刷新订单列表，用户界面仍停留在“待支付”假象。
  - **最小修复方案**：捕获 `409` 错误码时展示明确提示并调用 `onRefreshOrders()` 同步最新状态。

---

## 三、修复硬证据（Verification Before Completion）

1. **红-绿复现验证（Red → Green）**：
   - 新增并发取消与越权测试用例：`backend/src/orders/orders.service.spec.ts`（`rejects IDOR cancel`、`prevents double stock restore on concurrent cancel`）；修复前运行失败（Red），修复后全绿（Green）。
2. **全量确定性校验命令输出**：
   - `pnpm --filter api test orders.service.spec.ts` → **PASS (6/6 passed)**
   - `pnpm --filter web test CancelOrderModal.test.tsx` → **PASS (4/4 passed)**
   - `pnpm typecheck && pnpm lint` → **退出码 0（0 errors）**
   - `spec-harness check . --strict-radius` → **`[通过] 反作弊 Diff 扫描通过` + `[通过] 爆炸半径检查通过（2 个文件 / 38 行）`**
3. **增量独立复审**：已确认全部修改直击根因，无类型逃生舱，未破坏存量调用方。

---

## 四、复利沉淀建议

> 本次暴露的「先查后改导致并发重复回滚库存」极具共性。是否触发 `compound-retro` 将其沉淀为团队的后端集成测试模板？
