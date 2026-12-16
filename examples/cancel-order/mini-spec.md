# Mini-Spec — 取消订单全栈接口契约（标杆范例）

> 对应 PRD：`examples/cancel-order/prd.md`。编码与 `code-review-fix` Stage A 契约审查以此文档为唯一真相源。

## 1. 需求目标与验收底线
- **目标**：实现 C 端用户取消待支付订单并原子回滚库存。
- **验收底线**：正常取消成功 + 并发不重复加库存 + 越权拦截 + 前端四态防重。

## 2. 前后端接口契约（Contract-First）

### 接口：`POST /api/v1/orders/:orderId/cancel`
- **鉴权与权限**：必须携带有效登录态（`JwtAuthGuard`）；后端强制校验 `order.userId === currentUser.id`。
- **Path 参数**：
  - `orderId`: `string`（必填，64 位雪花 ID 字符串，防 JS 精度丢失）
- **Request Body（JSON）**：
  ```json
  {
    "reason": "string (optional, maxLength: 200)"
  }
  ```
- **成功响应（HTTP `200`）**：
  ```json
  {
    "orderId": "1902384719283741",
    "status": "CANCELLED",
    "cancelledAt": "2026-12-16T03:20:00Z"
  }
  ```
- **异常与错误码**：
  - `400` / `INVALID_PARAMS`：`reason` 超过 200 字符或类型非法
  - `401` / `UNAUTHORIZED`：未登录或 Token 失效
  - `403` / `ORDER_FORBIDDEN`：非本人订单（禁止越权）
  - `404` / `ORDER_NOT_FOUND`：订单不存在
  - `409` / `ORDER_STATE_CONFLICT`：订单当前不是 `PENDING` 状态（或已被并发取消）

## 3. 数据与状态边界
- **数据库事务与并发控制**：
  - 在同一事务内先执行条件原子更新：`UPDATE orders SET status = 'CANCELLED', cancel_reason = :reason, cancelled_at = NOW() WHERE id = :orderId AND user_id = :userId AND status = 'PENDING'`；
  - 仅当 `affectedRows === 1` 时，才执行 `UPDATE inventory SET stock = stock + :qty WHERE sku_id = :skuId`；
  - 事务内严禁调用外部 HTTP 接口。
- **前端关键状态**：
  - 确认按钮绑定 `isSubmitting`，请求中禁用；
  - 收到 `409` 时弹窗提示并触发订单列表重新拉取（`invalidateQueries`）。
- **明确不做（Out of Scope）**：不改动订单表历史老接口，不新增第三方依赖。
