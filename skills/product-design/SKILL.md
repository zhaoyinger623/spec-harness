---
name: product-design
description: 当要把一个模糊的产品想法、功能需求或用户痛点转化为结构化产品方案（.ai-local/prd.md）与前后端契约（.ai-local/mini-spec.md）时触发。先反问澄清，再裁剪 MVP、梳理状态机与边界条件。Use when turning a rough product idea or feature request into a structured PRD and full-stack contract before coding.
---

# 产品方案设计（`product-design`）

> **输出语言要求**：所有反问问题、PRD 文档（`.ai-local/prd.md`）与契约文档（`.ai-local/mini-spec.md`）必须使用符合中国人阅读习惯的简体中文，结论先行、条理清晰。

## 目标

将模糊的产品想法转化为**可评审、可落地、前后端无歧义**的产品方案（`.ai-local/prd.md`）与轻量技术契约（`.ai-local/mini-spec.md`），避免直接写代码导致的返工与过度设计。

---

## 前置读取

1. 通过 MCP 工具 `read_knowledge`（或直接读取 `spec-harness` 根目录下的文件）加载：
   - `knowledge/product-principles/product-framework.md`（产品决策心法与 MVP 裁剪原则）
   - `templates/prd.template.md`（PRD 模板）
   - `templates/mini-spec.template.md`（契约模板）
2. 若当前目录已存在 `.ai-local/project-profile.md`，一并读取以了解现有技术栈与业务约束。
3. 若 `knowledge/lessons-learned/` 下存在相关历史复盘，检索是否有可复用的产品模式或反模式。

---

## 执行流程（3 阶段）

### 阶段 1：高信息密度反问澄清（Interview First）
- **禁止拿到一句话需求就直接生成长篇大论**。
- 基于 `product-framework.md`，先提 **3~5 个最关键的澄清问题**（聚焦：目标用户是谁、核心成功指标、MVP 必须做与明确不做、权限与数据归属、异常/边界处理）。
- 若用户明确表示“你先按最佳实践帮我出初稿”，则显式列出你的**关键假设（Assumptions）**后再继续。

### 阶段 2：产出结构化产品方案（`.ai-local/prd.md`）
严格按 `templates/prd.template.md` 生成方案，必须包含：
1. **问题定义与目标用户**（痛点 + 预期结果）
2. **MVP 范围与明确不做（Non-Goals）**（防范围蔓延）
3. **核心用户路径与状态流转**（正常路径 + 异常/边界路径 + 状态机）
4. **前端交互四态与关键数据实体**（Loading / Empty / Error / Success + 权限边界）
5. **验收标准（Acceptance Criteria）**（可转化为测试用例的客观条件）

暂停并向用户展示核心决策点，等待确认或微调。

### 阶段 3：衔接全栈契约（`.ai-local/mini-spec.md`）
用户确认 PRD 后，基于 `templates/mini-spec.template.md` 将 PRD 翻译为 `.ai-local/mini-spec.md`（API 路径、入参/出参、错误码、数据库/状态边界），作为后续编码与 `code-review-fix` 核对契约一致性的唯一真相源。

---

## 完成标准
- `.ai-local/prd.md` 已落盘且经过用户确认（或明确标注待确认假设）。
- `.ai-local/mini-spec.md` 已生成，前后端字段与权限边界无歧义。
- 未改动任何业务源码。
