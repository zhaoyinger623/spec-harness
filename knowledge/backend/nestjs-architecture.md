# NestJS 企业级架构与编码规范（`nestjs-architecture.md`）

> 适用范围：NestJS（TypeORM / Prisma / Mongoose）。
> 融合提炼自 **NestJS 官方架构规范** 与 **40 条企业级 NestJS 最佳实践**，专治分层混乱、DTO 漏校验、循环依赖与事务泄漏。

---

## 1. 严格分层与职责边界

| 层级 | 允许做的事 | 严禁做的事 |
| :--- | :--- | :--- |
| **Controller** | 路由声明、Guard 鉴权、提取校验后的 DTO、调用 Service、返回响应 DTO | 写业务规则、直接操作数据库、写复杂 `if/else` 状态流转 |
| **Service** | 核心业务逻辑、事务编排、调用 Repository / 其他模块导出 Service | 直接接收 `@Req()`/`@Res()` HTTP 对象、直接暴露数据库 Entity 敏感字段 |
| **Repository / DAO** | 纯粹的数据读写与查询拼装 | 掺杂业务权限判断或跨领域副作用（如发短信/发事件） |

---

## 2. DTO 边界校验与防 Mass Assignment

全局必须开启 `ValidationPipe` 的 `whitelist: true`（推荐同时开启 `forbidNonWhitelisted: true` 与 `transform: true`），严禁把未经 DTO 声明的多余字段（如 `isAdmin`、`balance`）透传给数据库。

```ts
// ✅ 正例：全局强校验管道
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
);
```

* **响应脱敏**：返回给前端的数据必须经过显式 Response DTO 映射或 `@Exclude()`（配合 `ClassSerializerInterceptor`），严禁直接 `return userEntity` 泄露 `passwordHash` 等敏感字段。

---

## 3. 认证（Guard）、横切关注点与异常体系

* **默认安全（Secure by Default）**：推荐使用全局 `JwtAuthGuard`，仅对公开接口显式标注 `@Public()`，防止新写的接口忘记挂 Guard 裸奔。
* **资源归属校验（防 IDOR）**：所有按 `:id` 操作资源的 Service 方法，必须显式传入 `currentUser.id` 校验归属权或角色权限。
* **用框架异常而非裸 `throw new Error()`**：业务异常抛出语义化 `HttpException` 子类（`BadRequestException`、`ForbiddenException`、`ConflictException`、`NotFoundException`），由全局 `ExceptionFilter` 统一格式输出，严禁把数据库内部报错堆栈直接吐给前端。

---

## 4. 模块解耦与杜绝循环依赖

* **不要滥用 `forwardRef()`**：出现循环依赖通常意味着模块边界切分错误——应把共享逻辑抽成独立的底层模块，或使用 `EventEmitter2` / 消息队列解耦副作用（如“订单取消后发通知”）。
* **谨慎使用 `Scope.REQUEST`**：Request 作用域 Provider 会传染整条依赖链，导致每个请求重建所有依赖实例、性能骤降；除非万不得已，坚持默认单例（`Scope.DEFAULT`）。

---

## 5. 事务边界与异步安全

* 多表写操作必须通过 `dataSource.transaction(...)` 或 `prisma.$transaction(...)` 包裹；**严禁在事务回调内部调用耗时外部 HTTP/RPC 接口**。
* 所有异步操作必须显式 `await` 或处理失败回调，开启 ESLint `@typescript-eslint/no-floating-promises` 物理拦截悬空 Promise。
