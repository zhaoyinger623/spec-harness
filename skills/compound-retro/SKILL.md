---
name: compound-retro
description: 当完成一个需求、修完棘手 Bug 或结束 code-review-fix 闭环后，提炼高复利的产品或工程经验并反哺沉淀回 spec-harness 时触发。优先下沉为确定性 Lint/脚本规则，其次更新清单与避坑库。Use after finishing a feature, fixing a bug, or completing code review to compound lessons back into spec-harness.
---

# 复利复盘与规则沉淀（`compound-retro`）

> 借鉴自 `EveryInc/compound-engineering-plugin` 的复利工程闭环与 *All Code Is Slop* 信任倒金字塔。
> **输出语言要求**：所有复盘摘要、沉淀提案与新增知识条目必须使用地道简体中文，简明扼要、拒绝流水账。

## 目标

实现**复利工程（Compound Engineering）**：把每次产品设计打回、编码踩坑或 Code Review 抓出的真实问题，按**信任倒金字塔**沉淀回个人/团队资产库，让下一次 AI 比这一次更可靠。

---

## 执行流程（4 步）

### Step 1: 收集本次复盘素材
读取以下来源（存在则读）：
- `.ai-local/review-report.md`（本次 CR 暴露的 `Blocker`/`Major` 与人工介入项）
- 本次会话中用户手动修正或打回的方案/代码点
- 近期 `git diff` 或测试失败记录

### Step 2: 筛选值得沉淀的“高复利问题”
只提炼满足以下任一条件的问题（最多 1~3 条，宁缺毋滥，严禁记流水账）：
1. **重复出现**：同类错误在多个项目或多次对话中反复发生；
2. **代价高昂**：涉及安全越权、数据损坏、前后端契约劈叉或线上故障风险；
3. **非显性经验**：通用大模型默认不知道的特定产品决策模式或框架深坑。

### Step 3: 信任倒金字塔分类（决定沉淀到哪一层）
对每条提炼出的问题，按优先级给出落地方案（**优先往高层机器护栏下沉**）：
1. **Level 1（首选）— 确定性工具/脚本**：能否写成项目 ESLint/Ruff/Checkstyle 规则、TypeScript 类型约束、单元测试模板，或追加到 `scripts/anti-cheat-diff-check.sh`？
2. **Level 2（次选）— Layer 2 CR 清单 / 产品决策框架**：无法完全机械校验的语义问题，追加到 `knowledge/review-checklists/` 对应栈清单或 `knowledge/product-principles/product-framework.md`。
3. **Level 3（兜底）— 避坑案例库**：记录到 `knowledge/lessons-learned/`（含背景、反例、正例、触发信号）。

### Step 4: 人工确认后增量落盘
1. 向用户展示**极简沉淀提案**（改动哪个文件 + 精确新增的 3~5 行内容）。
2. 获得确认后，直接更新 `spec-harness` 仓库对应文件（保持原有结构简洁，不无限膨胀文档）。

---

## 完成标准
- 每次沉淀条目简短、可执行、有明确触发条件。
- 优先推动了确定性护栏升级，而非盲目堆砌长篇 Prompt。
