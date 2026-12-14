# Mini-Spec — 全栈轻量契约文档

> 存放在 `.ai-local/mini-spec.md`。写代码前花 5 分钟对齐，作为编码与 `code-review-fix` 核对前后端契约一致性的唯一真相源。

## 1. 需求背景与验收目标
- **一句话目标**：`<本次要解决什么问题>`
- **核心验收标准（Done 定义）**：
  1. `<场景 1>`
  2. `<场景 2>`

## 2. 前后端接口契约（Contract-First）

### 接口 1：`<METHOD> <PATH>`
- **鉴权与权限要求**：`<登录态 / 角色 / 资源归属校验>`
- **请求参数（Query / Path / Body）**：
  ```json
  {
    "field": "type (required/optional, constraints)"
  }
  ```
- **成功响应（HTTP `200` / `201`）**：
  ```json
  {
    "id": "string",
    "status": "ENUM_A | ENUM_B"
  }
  ```
- **异常与错误码**：
  - `400` / `<ERR_CODE>`：入参非法
  - `403` / `<ERR_CODE>`：无权操作该资源
  - `409` / `<ERR_CODE>`：状态冲突 / 重复提交

## 3. 数据与状态边界
- **数据库/状态变更**：`<是否涉及新表、字段变更、事务边界或并发控制>`
- **前端关键状态**：`<Loading / Empty / Error / Success 及防重策略>`
- **明确不做（Out of Scope）**：`<防止 AI 过度设计或顺手改老代码>`
