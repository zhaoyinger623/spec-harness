# Layer 2 CR Checklist — 后端专项（Python / Java / NestJS）

> 触发条件：本次 `git diff` 涉及 `.py`、`.java` 或后端 `.ts`（NestJS）文件时按需加载。

---

## 1. 认证、越权与入参安全（Blocker 级红线）

- **[Blocker] 认证（AuthN）与越权（AuthZ / IDOR）**：
  - 每个新增/修改的接口是否显式声明了认证守卫/拦截器（除明确公开接口外）？
  - 涉及按 ID 读写/删除资源时，是否校验了当前用户对该资源的**归属权或角色权限**（防止修改 URL 中的 ID 越权访问他人数据）？
- **[Blocker] 边界入参校验与 Mass Assignment**：
  - 入参是否在边界层强校验（NestJS `class-validator`/Zod、Python Pydantic、Java `@Valid`）？
  - 是否禁止直接把原始请求体整包透传给 ORM `create`/`update`（防止篡改 `role`、`balance`、`isAdmin` 等敏感字段）？
- **[Blocker] 注入与敏感信息泄露**：
  - 是否存在字符串拼接 SQL（必须使用参数化查询/ORM 绑定）、命令注入、SSRF 或路径遍历？
  - 密码、Token、身份证/手机号等敏感字段是否被意外序列化进响应 DTO 或打印到日志？

---

## 2. 数据一致性与并发安全

- **[Blocker] 事务边界与长事务**：
  - 跨表/多步写操作是否包裹在数据库事务中？
  - 事务内部是否混入了耗时的外部 HTTP/RPC/消息队列同步调用（易导致数据库连接池耗尽与死锁）？
- **[Blocker] 幂等性与并发竞态**：
  - 扣减库存/余额、订单创建、状态机流转等写操作是否考虑了并发竞态（唯一索引、乐观锁版本号、悲观锁或原子更新）与重复请求幂等性？

---

## 3. 性能、稳定性与资源管理

- **[Major] 查询性能与防拖垮**：
  - ORM 是否存在 **N+1 查询**（在循环里逐条查库）？
  - 列表接口是否强制分页，且对 `pageSize` / `limit` 设了安全上限（防止一次拉全表 OOM）？
- **[Major] 超时与资源释放**：
  - 所有外部 HTTP / RPC / DB / Redis 调用是否设置了明确超时（Timeout）？
  - 文件句柄、网络连接、流对象是否通过 `with` / `try-with-resources` / `finally` 正确释放？

---

## 4. 语言与框架高频雷区

### Python
- **[Major]** 函数签名是否使用了可变默认参数（如 `def fn(items=[])`）？
- **[Blocker]** `async def` 协程内是否调用了同步阻塞 I/O（如 `requests.get`、`time.sleep`、同步 DB 驱动）导致事件循环阻塞？
- **[Major]** 是否存在裸 `except:` / `except Exception:` 静默吞掉异常或丢失原始 traceback？

### NestJS
- **[Major]** 是否引入了模块或 Service 间的循环依赖？
- **[Blocker]** 全局或接口级 `ValidationPipe` 是否配合 DTO 校验并过滤多余字段（`whitelist: true`）？
- **[Major]** Service 层是否错误耦合了 HTTP 层对象（`@Req()` / `@Res()`），或存在未 `await` / 未捕获的 Promise rejection？

### Java
- **[Blocker]** `@Transactional` 失效陷阱：是否存在同类内部 `this.method()` 自调用导致 AOP 代理失效，或抛出受检异常（Checked Exception）但未配置 `rollbackFor = Exception.class`？
- **[Major]** 易空对象未判空或未用 `Optional` 导致 NPE；多线程环境下共享了非线程安全对象（如 `SimpleDateFormat`、无同步的可变共享集合）。

---

## 5. 倒金字塔下沉建议（优先交由机器拦截）

- **Python**：`ruff`（含 B006 可变默认参数、E722 裸 except、ASYNC 规则） + `mypy` / `pyright` + `pytest`
- **NestJS**：`tsc --noEmit` + ESLint（`@typescript-eslint/no-floating-promises`） + Jest/Supertest 接口测试
- **Java**：SpotBugs / Checkstyle / Error Prone + JUnit 5 事务与权限集成测试
