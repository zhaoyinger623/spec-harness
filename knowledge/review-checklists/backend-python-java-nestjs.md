# Layer 2 CR 清单 — 后端专项（Python / Java / NestJS）

> 触发条件：本次 `git diff` 涉及 `.py`、`.java` 或后端 `.ts`（NestJS）文件时按需加载。
> **来源融合**：内置融合 NestJS 最佳实践、OWASP 安全基线与 Python/Java 生产级踩坑精华（零风格冲突，离线即用）。

---

## 1. 认证、越权与入参安全（Blocker 级红线）

- **[Blocker] 认证（AuthN）与越权（AuthZ / IDOR）**：
  - 每个新增/修改接口必须显式声明认证守卫/拦截器（除明确公开接口外）；
  - 按 ID 读写/删除资源时，**必须校验资源归属权**（防修改 URL 中 `id` 越权访问他人数据）。
  ```ts
  // ❌ 反例：只按 id 查单，任何人改 URL 就能取消别人的订单（IDOR 越权）
  const order = await this.orderRepo.findOneBy({ id: orderId });

  // ✅ 正例：强制绑定当前登录用户归属校验
  const order = await this.orderRepo.findOneBy({ id: orderId, userId: currentUser.id });
  ```
- **[Blocker] 边界强校验与防 Mass Assignment**：
  入参必须在边界层强校验（NestJS `class-validator`/Zod + `whitelist: true`、Python Pydantic、Java `@Valid`），严禁把原始请求体直接塞进 ORM `update` 导致篡改 `role`/`balance`/`isAdmin`。
- **[Blocker] 注入与敏感信息泄露**：
  严禁字符串拼接 SQL（必须参数化查询/ORM 绑定）；严禁把密码、Token、手机号等隐私字段序列化进响应或打印到日志。

---

## 2. 数据一致性与并发安全

- **[Blocker] 事务边界与严禁长事务**：
  多步写操作（如“取消订单 + 回滚库存”）必须包裹在数据库事务中；**事务内严禁夹杂耗时外部 HTTP/RPC 调用**（否则极易拖垮连接池和触发死锁）。
- **[Blocker] 幂等性与并发扣减**：
  余额/库存扣减、状态机流转必须防并发竞态（条件更新 `WHERE stock >= :qty`、乐观锁版本号、唯一索引），不可“先查出来算好再写回”。

---

## 3. 性能、稳定性与资源管理

- **[Major] 杜绝 N+1 查询与无界分页**：
  禁止在 `for` 循环中逐条查库（应批量 `IN` 查询或 `JOIN`）；列表接口必须强制分页并限制最大 `pageSize`（防一次拉全表 OOM）。
- **[Major] 超时与资源释放**：
  所有外部 HTTP/RPC/DB/Redis 调用必须设明确超时（Timeout）；文件流与连接必须用 `with` / `try-with-resources` / `finally` 释放。

---

## 4. 语言与框架高频雷区

### NestJS
- **[Blocker]** 全局或接口级 `ValidationPipe` 必须开启 `whitelist: true`（建议配 `forbidNonWhitelisted: true`），防止多余字段透传。
- **[Major]** 禁止模块/Service 循环依赖；禁止将 `@Req()`/`@Res()` 耦合进 Service 业务逻辑；禁止存在未 `await` 的悬空 Promise。

### Python
- **[Blocker]** `async def` 协程内严禁调用同步阻塞 I/O（如 `requests.get`、`time.sleep`、同步 DB 驱动）卡死事件循环，应改用 `httpx.AsyncClient` / `asyncio.sleep`。
- **[Major]** 禁止可变默认参数（`def fn(items=[])`）；禁止裸 `except:` 吞掉异常与堆栈。
  ```python
  # ❌ 反例：多次调用共享同一个 list，引发幽灵 Bug
  def append_item(item: str, bucket: list[str] = []): ...

  # ✅ 正例
  def append_item(item: str, bucket: list[str] | None = None):
      bucket = [] if bucket is None else bucket
  ```

### Java
- **[Blocker]** `@Transactional` 失效两大经典陷阱：
  1. 同类内部 `this.method()` 自调用会绕过 Spring AOP 代理导致事务不生效；
  2. 默认仅对 `RuntimeException` 回滚，抛出受检异常必须显式配置 `@Transactional(rollbackFor = Exception.class)`。
- **[Major]** 易空对象须判空或使用 `Optional`；多线程环境禁止共享非线程安全对象（如 `SimpleDateFormat`）。

---

## 5. 倒金字塔下沉建议

- **Python**：`ruff`（`B006`、`E722`、`ASYNC`、`S`） + `mypy`/`pyright` + `pytest`
- **NestJS**：`tsc --noEmit` + ESLint（`no-floating-promises`） + Jest/Supertest
- **Java**：SpotBugs / Checkstyle + JUnit 5 事务与权限集成测试
- 进阶扩展：如需自动拉取社区完整领域包，可运行 `spec-harness pack auto .`
