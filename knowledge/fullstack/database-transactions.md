# 数据库、事务与高并发避坑指南（`database-transactions.md`）

> 适用范围：PostgreSQL / MySQL + TypeORM / Prisma / SQLAlchemy / MyBatis / JPA。
> 聚焦线上最容易引发数据损坏、死锁与慢查询雪崩的 5 类核心问题。

---

## 1. 事务边界铁律（防脏数据与连接池打满）

* **多步强一致写操作必须在同一事务内**：如“更新订单状态为已取消 + 回滚商品库存 + 写入状态流水”，必须全部成功或全部回滚。
* **严禁长事务**：事务块内部**只做数据库读写**，严禁发起外部 HTTP/RPC 请求、发邮件、上传文件或等待用户响应（会把 DB 连接池锁死导致全站不可用）。
* **先更新数据库，再发异步事件**：通知类副作用（发短信/推 MQ）必须在事务提交成功后再触发，或使用 Transactional Outbox 模式保证最终一致。

---

## 2. 并发扣减与状态机防竞态（杜绝超卖与重复取消）

**反模式（Read-Modify-Write 竞态）**：两个并发请求同时读到 `status = 'PENDING'`，然后都执行取消并把库存加回两次！

```sql
-- ❌ 反例：先 SELECT 再 UPDATE，并发下会重复加库存
-- 1. SELECT status FROM orders WHERE id = 100;  -> 两个请求都读到 'PENDING'
-- 2. UPDATE orders SET status = 'CANCELLED' WHERE id = 100;
-- 3. UPDATE inventory SET stock = stock + 2 WHERE sku_id = 5;  -> 库存多加了一次！

-- ✅ 正例：条件原子更新（CAS）+ 校验受影响行数 affectedRows === 1
UPDATE orders
SET status = 'CANCELLED', updated_at = NOW()
WHERE id = :orderId AND user_id = :userId AND status = 'PENDING';
-- 仅当 affectedRows == 1 时，才继续执行库存回滚！否则抛出 409 状态冲突。
```

---

## 3. 根治 N+1 查询与慢查询

* **严禁在 `for` 循环中查库**：收集所有关联 ID 后，用 `WHERE id IN (...)` 或 ORM `include` / `preload` / `JOIN` 一次查出再在内存组装 Map。
* **列表查询必须带索引与上限**：高频 `WHERE`、`ORDER BY`、`JOIN` 列必须有合适索引（注意联合索引最左前缀原则）；禁止无 `LIMIT` 的全表扫描。
* **避免 `SELECT *` 拉取大字段**：含大文本（`TEXT`/`JSONB` 详情）的表在列表页只查所需列。

---

## 4. 零停机 Schema 变更原则（Migration 红线）

> 注意：任何涉及数据库 Schema / Migration 的修改都受**高危人工门禁**保护，AI 必须暂停请人类确认。
* **新增字段**：优先设为可空（`NULL`）或带轻量默认值，避免大表全表重写锁表。
* **删除/重命名列**：严禁直接一步 `DROP COLUMN` 或 `RENAME COLUMN`（会导致正在滚动发布的老版本服务直接报错）——必须按「代码停止读写 → 观察确认 → 再删列」分两步走。
* **大表建索引**：PostgreSQL 使用 `CREATE INDEX CONCURRENTLY`，MySQL 确认在线 DDL 策略，避免阻塞线上写入。
