# spec-harness 知识库智能路由索引（`knowledge/INDEX.md`）

> **渐进式披露原则（Progressive Disclosure）**：
> 严禁一次性将所有知识文档全量塞进上下文！AI Agent 与开发者应根据**当前任务场景**与**改动文件后缀**，按此索引表只精准读取 **1~3 份**最相关的深度指南。

---

## 一、按开发阶段与业务场景路由

| 当前任务场景 | 必读 / 推荐加载的知识文档 |
| :--- | :--- |
| **产品方案设计（PRD / 需求澄清 / MVP 裁剪）** | `knowledge/product-principles/product-framework.md` |
| **前后端联调契约设计（API / 错误码 / 分页 / 幂等）** | `knowledge/fullstack/api-contract-design.md` |
| **前端页面交互、表单、布局防溢出与无障碍** | `knowledge/frontend/ui-interaction-craft.md` |
| **编写测试 / TDD / 修 Bug 补测** | `knowledge/fullstack/testing-strategy.md` |
| **涉及鉴权、权限、用户输入、敏感数据** | `knowledge/fullstack/security-owasp-baseline.md` |
| **涉及多表写操作、事务、库存/余额并发、慢查询** | `knowledge/fullstack/database-transactions.md` |
| **涉及 Redis 缓存、异步任务、MQ 消费与重试** | `knowledge/fullstack/caching-and-queues.md` |
| **涉及日志、链路追踪、报错监控与健康探针** | `knowledge/fullstack/observability-logging.md` |
| **查看历史个人/团队复利避坑记录** | `knowledge/lessons-learned/README.md` |

---

## 二、按改动文件类型路由（编码 & Code Review 自动按需加载）

| 涉及技术栈 / 文件特征 | 编码与架构指南（事前写对） | CR 检查清单（事后严查） |
| :--- | :--- | :--- |
| **所有改动（每次必加载）** | `knowledge/fullstack/api-contract-design.md`（涉及接口时） | `knowledge/review-checklists/common-contract.md` |
| **React / Next.js（`.tsx` / `.jsx`）** | `knowledge/frontend/react-best-practices.md`<br>`knowledge/frontend/typescript-strict.md`<br>`knowledge/frontend/ui-interaction-craft.md` | `knowledge/review-checklists/frontend-react-vue.md` |
| **Vue 3 / Nuxt（`.vue`）** | `knowledge/frontend/vue-best-practices.md`<br>`knowledge/frontend/typescript-strict.md`<br>`knowledge/frontend/ui-interaction-craft.md` | `knowledge/review-checklists/frontend-react-vue.md` |
| **NestJS（后端 `.ts`）** | `knowledge/backend/nestjs-architecture.md`<br>`knowledge/frontend/typescript-strict.md` | `knowledge/review-checklists/backend-python-java-nestjs.md` |
| **Python / FastAPI（`.py`）** | `knowledge/backend/python-fastapi.md` | `knowledge/review-checklists/backend-python-java-nestjs.md` |
| **Java / Spring Boot（`.java`）** | `knowledge/backend/java-spring.md` | `knowledge/review-checklists/backend-python-java-nestjs.md` |

---

## 三、标杆成品范例参考

需要直观了解 `spec-harness` 高质量产物标准时，参考：
- `examples/cancel-order/prd.md` — 高质量产品方案成品示例
- `examples/cancel-order/mini-spec.md` — 高质量前后端契约成品示例
- `examples/cancel-order/review-report.md` — 高质量两阶段 CR 与防回归修复证据示例
