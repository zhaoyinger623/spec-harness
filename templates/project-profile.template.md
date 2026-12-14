# Project Profile (Layer 1 — 团队/项目既有约定)

> 由 `adapt-project` 技能生成，存放在目标仓库的 `.ai-local/project-profile.md`（已被 `.git/info/exclude` 忽略，不提交进团队 Git）。
> **冲突规则**：本文件定义的团队约定优先级高于个人默认偏好（Layer 3）。

## 1. 基本信息与技术栈
- **项目名称 / 仓库类型**：`<单体仓库 / Monorepo>`
- **前端技术栈**：`<React / Vue / TS / 状态管理 / UI 库 / 构建工具>`
- **后端技术栈**：`<Python / Java / NestJS / ORM / 数据库 / 缓存>`

## 2. 确定性硬护栏命令（供阶段 1 预检自动执行）
- **前端 TypeCheck**：`<e.g., pnpm --filter web typecheck>`
- **前端 Lint**：`<e.g., pnpm --filter web lint>`
- **前端 Test**：`<e.g., pnpm --filter web test -- --run>`
- **后端 TypeCheck / Compile**：`<e.g., mypy . / mvn test-compile / pnpm --filter api build>`
- **后端 Lint**：`<e.g., ruff check . / mvn checkstyle:check>`
- **后端 Test**：`<e.g., pytest tests/path/to/test.py>`

## 3. 团队强约定（必须无条件服从）
- **目录与分层习惯**：`<记录扫描到的真实目录结构>`
- **命名与代码风格**：`<遵循项目 Linter / Formatter，不额外提出风格修改意见>`
- **错误处理与日志模式**：`<记录项目既有的异常基类、统一响应结构、Logger 工具>`
- **Git / PR 规范**：`<Commit 格式、分支命名等>`

## 4. 项目自带 AI / 工程规范来源
- 已发现的团队规范文件：`<列出 AGENTS.md / CLAUDE.md / CONTRIBUTING.md 等路径>`
