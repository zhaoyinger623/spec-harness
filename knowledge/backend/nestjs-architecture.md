# NestJS 企业级架构与生产规范（`nestjs-architecture.md`）

> 适用范围：NestJS（TypeORM / Prisma / BullMQ）。
> 融合提炼自 **NestJS 官方架构设计** 与 **40 条企业级 NestJS 最佳实践**，覆盖分层、请求生命周期、DTO 校验、安全守卫、配置校验、优雅停机与可观测性。

---

## 快速自检清单（Top 12 红线）
1. Controller 只做路由/鉴权/入参提取，业务逻辑严禁写在 Controller
2. Service 严禁依赖 `@Req()` / `@Res()` HTTP 对象
3. 全局 `ValidationPipe` 必须开启 `whitelist: true` + `transform: true`
4. 响应必须走 Response DTO 或 `@Exclude()`，严禁裸返回数据库 Entity
5. 认证推荐全局 `JwtAuthGuard` + `@Public()` 白名单（默认安全）
6. 按 `:id` 操作资源必传 `currentUser.id` 校验归属权（防 IDOR）
7. 环境变量必须在启动时用 Zod/Joi 强校验，缺配置立刻启动失败（Fail Fast）
8. 严禁滥用 `forwardRef()` 掩盖循环依赖，应抽底层模块或事件解耦
9. 慎用 `Scope.REQUEST`（会传染整条依赖链拖垮吞吐）
10. 多表写操作必包事务，事务内严禁发外部 HTTP/RPC
11. 必须开启 `app.enableShutdownHooks()` 与健康检查探针
12. 全局 `ExceptionFilter` 统一兜底，绝不向前端泄露内部 SQL / 堆栈

---

## 1. 请求生命周期与组件职责铁律

牢记 NestJS 精确执行顺序，**把逻辑放在正确的层级，绝不张冠李戴**：
```text
请求进入 ─▶ Middleware（日志/TraceId/CORS）
         ─▶ Guard（AuthN 认证 + AuthZ 角色权限）
         ─▶ Interceptor 前置（超时/缓存/性能计时）
         ─▶ Pipe（DTO 类型转换与入参校验）
         ─▶ Controller ─▶ Service ─▶ Repository
         ─▶ Interceptor 后置（响应脱敏与统一包装）
         ─▶ ExceptionFilter（异常统一映射）
```

* **不要在 Middleware 里做权限校验**：Middleware 拿不到 `ExecutionContext`（不知道当前 Handler 上挂了什么 `@Roles()` / `@Public()` 元数据），认证与权限一律用 **Guard**。

---

## 2. DTO 边界强校验与防 Mass Assignment

```ts
// ✅ 正例：全局强校验管道
app.useGlobalPipes(
  new ValidationPipe({
    whitelist: true,            // 自动剥离 DTO 中未声明的多余字段（防 Mass Assignment）
    forbidNonWhitelisted: true, // 出现非法多余字段直接 400 拒绝
    transform: true,            // 自动转换为 DTO 类实例与目标基础类型
  }),
);
```

* **出参脱敏**：禁止直接 `return await this.userRepo.findOneBy({ id })`；必须映射为显式 Response DTO 或使用 `ClassSerializerInterceptor` + `@Exclude()` 剔除 `passwordHash`、`salt` 等敏感列。

---

## 3. 启动期环境变量强校验（Fail Fast）

严禁在业务代码里到处写 `process.env.JWT_SECRET!`（漏配环境变量要等到线上第一个请求才炸！）：
```ts
// ✅ 正例：ConfigModule 启动即用 Zod 校验，缺配置直接拒绝启动
ConfigModule.forRoot({
  isGlobal: true,
  validate: (env) => EnvSchema.parse(env),
});
```

---

## 4. 异常体系与防信息泄露

* 业务逻辑错误一律抛出语义化 `HttpException`（`BadRequestException` / `ForbiddenException` / `NotFoundException` / `ConflictException`），附带机器可读的业务错误码（如 `ORDER_STATE_CONFLICT`）。
* 全局 `AllExceptionsFilter` 区分已知业务异常与未知 `500` 异常：未知异常记录完整堆栈 + `requestId` 到服务端日志，返回给前端的只有脱敏文案 + `requestId`。

---

## 5. 模块解耦、作用域与防循环依赖

* **不要把 `forwardRef()` 当常态**：两个模块互相注入通常说明领域边界画错了——把共享读/写抽成独立的 `Shared/Core` 模块，或用 `@nestjs/event-emitter` / 消息队列（BullMQ）解耦“主流程”与“通知/审计副作用”。
* **默认单例（`Scope.DEFAULT`）**：避免使用 `Scope.REQUEST`（每个请求重建整条依赖链，GC 压力暴增）；请求级上下文（如 `requestId`、`currentUser`）优先通过 `AsyncLocalStorage`（如 `nestjs-cls`）透传。

---

## 6. 定时任务 / 队列幂等与优雅停机

* **多实例部署防 Cron 重复跑**：`@Cron()` 在 K8s 多副本下每个 Pod 都会触发！必须配 Redis 分布式锁（如 Redlock）或改用支持单次消费的队列（BullMQ）。
* **优雅停机与探针**：`main.ts` 必须调用 `app.enableShutdownHooks()`，确保收到 `SIGTERM` 时先停止接收新请求、等待在途事务和数据库连接安全关闭；配合 `@nestjs/terminus` 暴露 `/health/live` 与 `/health/ready`。
* **结构化日志**：生产环境禁用默认 `console.log`，使用 `nestjs-pino` 输出 JSON 结构化日志并自动关联 `requestId`。
