---
name: adapt-project
description: 当首次进入新项目仓库，或项目技术栈、Linter、测试命令发生变化时触发。自动扫描仓库配置与代码风格，生成本地 Layer 1 项目画像（.ai-local/project-profile.md），避免个人规范与团队规范冲突。Use when entering a new repository or when tech stack, linters, or test commands change to generate a local Layer 1 profile.
---

# 新项目侦察与 Layer 1 画像生成（`adapt-project`）

> **输出语言要求**：生成的 `.ai-local/project-profile.md` 及向用户汇报的侦察摘要，必须使用自然流畅的简体中文（结论先行，命令与代码标识保留英文）。

## 目标

在不修改团队任何受 Git 追踪文件的前提下，自动识别当前项目的技术栈、构建/类型/Lint/测试命令以及团队既有代码风格，输出 `.ai-local/project-profile.md` 作为 **Layer 1（最高优先级团队约定）** 的唯一真相源。

---

## 执行步骤

### Step 1: 扫描仓库配置与既有规范
只读检查以下文件（存在则读，不存在则跳过，不要臆测）：
1. **已有 AI / 团队文档**：`AGENTS.md`、`CLAUDE.md`、`.cursor/rules/`、`CONTRIBUTING.md`、`README.md`。
2. **前端配置**：`package.json`、`tsconfig.json`、`eslint.config.*` / `.eslintrc*`、`biome.json`、`prettier*`、`vite.config.*` / `next.config.*`。
3. **后端配置**：
   - Node / NestJS：`nest-cli.json`、`package.json`、`ormconfig*` / `prisma/schema.prisma`
   - Python：`pyproject.toml`、`requirements*.txt`、`ruff.toml`、`mypy.ini`、`pytest.ini`
   - Java：`pom.xml`、`build.gradle*`、`checkstyle.xml`、`application*.yml`
4. **CI 与护栏**：`.github/workflows/*`、`.gitlab-ci.yml`、`.husky/*`、`.pre-commit-config.yaml`。

### Step 2: 抽样观察真实代码风格（最多 3~4 个文件）
在前端与后端主业务目录各抽样阅读 1~2 个近期或核心业务文件，提取：
- 目录与分层习惯（如 Feature-based vs Layer-based、Controller/Service/Repo 划分）；
- 状态管理、API 请求封装、表单校验、错误处理与日志记录的现有模式；
- 明确的团队命名与注释习惯。

### Step 3: 验证确定性命令可用性
确认并记录以下精确命令（如果仓库是 Monorepo，按子包分别列出）：
- **TypeCheck 命令**（如 `pnpm typecheck`、`tsc --noEmit`、`mypy .`）
- **Lint 命令**（如 `pnpm lint`、`ruff check .`、`mvn checkstyle:check`）
- **Unit / Integration Test 命令**（支持单文件或增量运行的精确命令）
- **Build 命令**

### Step 4: 生成 `.ai-local/project-profile.md`
读取 `templates/project-profile.template.md`（优先使用 MCP 工具 `read_asset`，或运行 `spec-harness read templates/project-profile.template.md`，或读取本技能所在仓库的 `../../templates/project-profile.template.md`），按模板结构写入目标仓库的 `.ai-local/project-profile.md`。

### Step 5: 自动确保物理隐身
如果目标仓库尚未初始化 `.ai-local/` 本地忽略规则，直接运行 `spec-harness init .`（或将 `.ai-local/` 写入 `.git/info/exclude`），确保 `git status` 保持完全干净。

---

## 完成标准
- `.ai-local/project-profile.md` 已生成，且所有列出的命令均来自真实配置文件（无编造命令）。
- 未修改任何团队受 Git 追踪的文件。
