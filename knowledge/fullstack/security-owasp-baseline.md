# 全栈安全基线（`security-owasp-baseline.md`）

> 融合提炼自 **OWASP Top 10** 与 **Trail of Bits 安全审计规范**。
> 本文件全部条目属于 **Layer 2 安全红线（Blocker）**——无论团队风格如何，任何新增代码触碰以下红线均必须拦截修复。

---

## 1. 认证（AuthN）与越权防护（AuthZ / IDOR）—— 线上最高发漏洞

* **永远不要相信前端传来的 `userId` / `role` / `price`**：当前操作人身份必须从服务端验签后的 Session / JWT 中提取，价格和金额必须由后端查库计算。
* **防水平越权（IDOR）**：任何按资源 ID 进行查/改/删的操作，SQL/ORM 查询条件必须强制绑定 `userId = currentUser.id`（或校验租户 `tenantId` / 角色权限）。
* **防垂直越权**：管理端接口必须在服务端 Guard/Interceptor 校验角色，绝不能仅靠前端隐藏按钮。

---

## 2. 注入攻击与边界校验

* **SQL 注入**：100% 使用参数化查询 / ORM 绑定参数；动态 `ORDER BY` 排序字段必须经过**白名单枚举校验**，禁止直接拼接用户输入。
* **命令注入 / 路径遍历**：调用系统命令禁止 `exec("cmd " + userInput)`（改用 `execFile` 数组传参）；读取/下载文件必须 `path.resolve` 后校验前缀仍在允许目录内（防 `../../etc/passwd`）。
* **SSRF（服务端请求伪造）**：后端根据用户提供的 URL 发 HTTP 请求（如头像抓取、Webhook）时，必须校验协议仅限 `http/https` 并禁止访问内网 IP 段（`127.0.0.1`、`169.254.169.254`、`10.0.0.0/8` 等）。
* **XSS（跨站脚本）**：前端禁止未经净化的 `dangerouslySetInnerHTML` / `v-html`；动态 `href` 必须拒绝 `javascript:` 协议。

---

## 3. 敏感数据、密钥与日志脱敏

* **零硬编码密钥**：API Key、JWT Secret、数据库密码严禁写死在源码或提交到 Git，必须通过环境变量/密钥管理服务注入。
* **密码存储**：一律使用加盐慢哈希算法（`Argon2id` / `bcrypt` / `scrypt`），严禁明文或 `MD5`/`SHA256` 直接存密码。
* **响应与日志脱敏**：响应 DTO 剔除 `passwordHash`、`secret` 等内部字段；日志严禁打印完整 Authorization Header、Cookie、密码、身份证号与完整银行卡号。

---

## 4. 接口防刷与传输安全

* **高敏接口限流（Rate Limiting）**：登录、短信验证码、找回密码、下单等接口必须配置 IP / 账号级限流，防撞库与短信轰炸。
* **Cookie 安全属性**：认证 Cookie 必须设置 `HttpOnly`、`Secure` 与合理的 `SameSite`（`Lax`/`Strict`），配合 CSRF 防护机制。
