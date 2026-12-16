# Java / Spring Boot 生产级编码与架构规范（`java-spring.md`）

> 适用范围：Java 17 / 21、Spring Boot 3、JPA / MyBatis、Spring Security。
> 聚焦 Spring 事务陷阱、JPA/HikariCP 性能雪崩、线程池安全、并发与空指针治理。

---

## 快速自检清单（Top 12 红线）
1. `@Transactional` 必须显式写 `rollbackFor = Exception.class`
2. 严禁同类内部 `this.method()` 自调用触发 `@Transactional`（AOP 代理失效）
3. 事务内严禁 `try/catch` 吞异常，严禁夹杂耗时外部 HTTP/RPC 调用
4. JPA 项目必须设置 `spring.jpa.open-in-view=false`，杜绝 View 层隐式 N+1 与连接泄漏
5. Controller 入参用 Request DTO + `@Valid`，出参用 Response DTO，严禁暴露 Entity
6. 禁止使用 `Executors.newCachedThreadPool()` / `newFixedThreadPool()`（无界队列/线程 OOM 风险）
7. Spring Bean 默认单例，严禁在 Controller/Service 定义可变实例成员变量
8. 金额计算一律使用 `BigDecimal(String)`，严禁 `double` / `float`
9. 集合查询无结果返回 `List.of()` / 空集合，严禁返回 `null`
10. 禁止共享非线程安全类（`SimpleDateFormat`），一律用 `java.time.*`
11. 外部调用必配连接超时与读超时，流/连接必用 `try-with-resources`
12. 开启 `server.shutdown=graceful` 与 Actuator `/actuator/health/liveness` & `readiness`

---

## 1. `@Transactional` 深度避坑（线上事故第一大源头）

1. **自调用失效**：`ServiceA.foo()` 直接调 `this.bar()`（`@Transactional` 标在 `bar` 上），不会经过 Spring CGLIB/JDK 代理，事务完全静默失效。解法：拆到另一个 Service，或使用 `TransactionTemplate` 编程式事务精准控制边界。
2. **受检异常不回滚**：一律显式标注 `@Transactional(rollbackFor = Exception.class)`。
3. **只读查询标 `readOnly = true`**：纯查询事务加 `@Transactional(readOnly = true)`，可跳过 Hibernate 脏检查（Dirty Checking）并支持读写分离路由。
4. **事务传播与长事务**：切勿把外部支付/短信 HTTP 调用包进 DB 事务，否则下游超时 10 秒就会把 HikariCP 连接池（通常仅 10~30 条连接）瞬间打满导致全站雪崩。

---

## 2. JPA / MyBatis 与 HikariCP 性能红线

* **强制关闭 Open Session In View（OSIV）**：
  `spring.jpa.open-in-view=false`——否则整个 HTTP 请求生命周期（哪怕只是在序列化 JSON 或等外部接口）都会一直霸占一条数据库连接！
* **根治 JPA N+1**：关联查询显式使用 `@EntityGraph` 或 JPQL `JOIN FETCH`；MyBatis 严禁在 Java `for` 循环中逐条调 Mapper，改用批量 `IN` 查询。
* **分页查询严禁 `JOIN FETCH` 集合关联**：Hibernate 会在内存中拉全表再分页（`HHH90003004` 告警），必须拆成「先分页查主表 ID → 再按 ID 批量查子表」。

---

## 3. 线程池与异步并发红线

* **严禁使用 `Executors` 默认工厂方法**：
  - `newFixedThreadPool` / `newSingleThreadExecutor` 使用无界 `LinkedBlockingQueue`，高并发直接 OOM；
  - `newCachedThreadPool` 最大线程数为 `Integer.MAX_VALUE`，突发流量直接打爆 CPU 和内存。
* **必须显式配置有界 `ThreadPoolTaskExecutor`**（明确核心线程数、最大线程数、有界队列容量、有意义的线程名前缀及拒绝策略如 `CallerRunsPolicy`），并配置 `TaskDecorator` 透传 MDC `traceId` 与安全上下文！
* **`CompletableFuture` 必须显式传入自定义线程池**，禁止把阻塞 I/O 丢进全局共享的 `ForkJoinPool.commonPool()`。

---

## 4. 安全、校验与全局异常处理

* **Spring Security 权限下沉**：除了 URL 级拦截，核心 Service/Controller 方法使用 `@PreAuthorize` 或显式校验 `order.getUserId().equals(currentUserId)` 防止 IDOR 越权。
* **分组校验**：新建与更新共用 DTO 时，利用 `@Validated(CreateGroup.class)` 区分必填约束；跨字段业务校验不漏网。
* **统一异常兜底**：通过 `@RestControllerAdvice` 统一捕获 `BusinessException`、`MethodArgumentNotValidException`、`ConstraintViolationException` 和兜底 `Exception`，记录完整日志并只返回脱敏错误结构。

---

## 5. 空指针、精度与优雅停机

* Repository 单条查询返回 `Optional<T>`，用 `.orElseThrow()` 替代裸 `.get()`；判等用 `Objects.equals(a, b)`。
* 金额与汇率计算一律使用 `new BigDecimal("19.90")`（严禁 `new BigDecimal(0.1)` 浮点构造），除法必须显式指定 `RoundingMode`。
* `application.yml` 开启优雅停机：`server.shutdown: graceful` + `spring.lifecycle.timeout-per-shutdown-phase: 30s`。
