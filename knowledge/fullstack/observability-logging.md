# 可观测性、结构化日志与排障规范（`observability-logging.md`）

> 适用范围：全栈前后端服务（React/Vue + NestJS/Python/Java）。
> 核心目标：**线上出任何问题，能在 3 分钟内通过一个 `requestId` 串起前端报错、后端日志与数据库异常，而不是大海捞针。**

---

## 1. 全链路 `requestId` / `traceId` 透传

* **入口生成，全程透传**：API 网关或后端入口中间件读取请求头 `X-Request-Id`（若无则生成 UUID），存入请求上下文（Node `AsyncLocalStorage` / Python `contextvars` / Java `MDC`），并写回响应头 `X-Request-Id`。
* **前端错误页展示 `requestId`**：当接口返回 `5xx` 或未知异常时，前端错误提示或控制台展示该 `requestId`，用户截图一发就能 10 秒定位服务端精确日志。
* **异步任务不丢链路**：跨线程、发 MQ、调用下游 HTTP 服务时，必须显式透传 `traceId` / `requestId`。

---

## 2. 结构化日志与日志级别纪律

* **生产环境一律输出 JSON 结构化日志**（含 `timestamp`、`level`、`requestId`、`userId`、`route`、`durationMs`、`err`），严禁裸用 `console.log` / `print` / `System.out.println`。
* **日志级别不乱用（防告警疲劳）**：
  - `ERROR`：**需要人立刻关注的真实故障**（未预期 `500`、DB 断连、资金/库存不一致、第三方核心依赖持续失败）；
  - `WARN`：可自愈或预期内的异常波动（触发限流 `429`、外部接口重试 1 次后成功、降级兜底生效）；
  - `INFO`：关键业务里程碑（订单创建/取消成功、支付回调完成、服务启停），禁止在高频循环里打 `INFO`；
  - `DEBUG`：开发排障细节，生产默认关闭。
* **严禁把用户正常校验失败（如密码输错 `401`、表单填错 `400`）打成 `ERROR`**（否则线上满屏红字淹没真故障）。

---

## 3. 日志脱敏红线（安全合规）

所有日志拦截器/序列化器必须自动脱敏或剔除以下字段：
* `password`、`passwordHash`、`token`、`accessToken`、`refreshToken`、`authorization`、`cookie`、`secret`、`apiKey`；
* 身份证号、完整银行卡号、手机号（如需排查，仅保留前 3 后 4 位掩码）。

---

## 4. 黄金四指标与健康探针（RED + Probes）

* **服务核心监控指标**：请求速率（Rate）、错误率（Errors，区分 `4xx` 与 `5xx`）、延迟分位值（Duration：`P50` / `P95` / `P99`）以及 DB/Redis 连接池使用率。
* **K8s / 容器双探针分离**：
  - **存活探针（`/health/live`）**：只检查进程本身是否存活（**严禁在 live 里连 DB/Redis**，否则 DB 抖动 2 秒会导致所有业务容器集体重启雪崩！）；
  - **就绪探针（`/health/ready`）**：检查 DB、Redis 等核心依赖是否就绪，决定是否切入流量。
