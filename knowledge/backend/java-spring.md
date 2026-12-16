# Java / Spring Boot 生产级编码规范（`java-spring.md`）

> 适用范围：Java 17/21、Spring Boot 3、MyBatis / JPA。
> 聚焦 Spring 事务失效、空指针治理、并发安全与分层隔离等高频线上故障点。

---

## 1. `@Transactional` 四大经典失效陷阱（Blocker 高发区）

1. **同类内部 `this.method()` 自调用**：绕过 Spring AOP 代理，事务完全不生效！必须拆到独立 Service 或通过代理对象调用。
2. **受检异常（Checked Exception）默认不回滚**：Spring 默认只对 `RuntimeException` 和 `Error` 回滚；业务事务一律显式写 **`@Transactional(rollbackFor = Exception.class)`**。
3. **方法内 `try/catch` 吞掉异常**：异常被吞且未重新抛出（或未调用 `TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()`），导致事务照常提交脏数据！
4. **事务内执行耗时外部 HTTP/RPC 调用**：严重占用数据库连接池引发雪崩，应把外部调用移出事务或采用异步补偿/发件箱模式（Outbox）。

```java
// ✅ 正例：显式 rollbackFor + 严禁吞异常 + 只包裹 DB 写操作
@Transactional(rollbackFor = Exception.class)
public void cancelOrder(Long orderId, Long currentUserId) {
    Order order = orderRepository.findByIdAndUserId(orderId, currentUserId)
        .orElseThrow(() -> new BusinessException(ErrorCode.ORDER_NOT_FOUND));
    if (!order.canCancel()) {
        throw new BusinessException(ErrorCode.INVALID_ORDER_STATE);
    }
    order.markCancelled();
    int updated = inventoryRepository.restoreStock(order.getSkuId(), order.getQuantity());
    if (updated == 0) {
        throw new BusinessException(ErrorCode.INVENTORY_RESTORE_FAILED);
    }
}
```

---

## 2. 分层隔离与入参校验

* **DTO 与 Entity 严格隔离**：Controller 层入参必须使用独立 Request DTO + `@Valid`（`jakarta.validation`），出参必须转换为 Response DTO，严禁直接把 JPA/MyBatis Entity 暴露为接口入参或返回值（防 Mass Assignment 与敏感字段泄露 + 防 JPA 懒加载序列化异常）。
* **全局异常处理**：统一通过 `@RestControllerAdvice` 捕获业务异常、校验异常（`MethodArgumentNotValidException`）和兜底系统异常，绝不把 Java 堆栈直接返回前端。

---

## 3. 空指针（NPE）与类型安全治理

* **善用 `Optional` 与显式判空**：Repository 单条查询返回 `Optional<T>`，禁止直接 `.get()`（用 `.orElseThrow()`）；常量放前面比对（`Objects.equals(a, b)` 或 `"PAID".equals(status)`）。
* **集合不返回 `null`**：查询列表无结果时返回 `Collections.emptyList()` / `List.of()`，绝不返回 `null` 逼迫所有调用方判空。
* **金额与高精度计算一律用 `BigDecimal`**（且用字符串构造 `new BigDecimal("0.1")`），严禁使用 `double` / `float` 算钱。

---

## 4. 并发安全与资源释放

* **Spring Bean 默认单例**：Controller / Service / Component 中严禁定义可变的实例成员变量（会引发多线程串数据）。
* **禁用非线程安全老类**：禁止共享 `SimpleDateFormat`，一律使用线程安全的 `java.time.format.DateTimeFormatter` / `Instant` / `LocalDateTime`。
* **资源自动关闭**：所有流、连接、HTTP Response 必须使用 `try-with-resources`，外部调用必须配置连接超时与读取超时。
