# Layer 2 CR Checklist — 前端专项（React / Vue）

> 触发条件：本次 `git diff` 涉及前端 `.tsx` / `.jsx` / `.ts` / `.js` / `.vue` 文件时按需加载。

---

## 1. 副作用、状态与竞态（Blocker 级高发区）

### React 专项
- **[Blocker] 滥用 `useEffect`**：
  - 是否用 `useEffect` + `setState` 计算本可直接派生的状态（Derived State）或处理本应放在事件回调里的逻辑？
- **[Blocker] 异步竞态与清理缺失**：
  - `useEffect` 内发起异步请求或订阅时，是否缺少 `AbortController` / `cancelled` 标记或 cleanup 函数，导致慢请求覆盖快请求或组件卸载后泄漏？
- **[Blocker] 依赖数组与闭包陷阱**：
  - `useEffect` / `useMemo` / `useCallback` 依赖是否漏写（陈旧闭包）或传入每次渲染重建的对象导致死循环？

### Vue 专项
- **[Blocker] 响应式破坏与 Props 越界**：
  - 是否直接解构 `reactive` 对象导致响应式丢失（应使用 `toRefs` 或保持对象访问）？
  - 是否直接修改 `props`（单向数据流破坏）？
- **[Blocker] 侦听器循环与清理**：
  - `watch` / `watchEffect` 是否存在隐式相互触发的死循环？异步侦听是否未通过 `onCleanup` 取消过期请求？

---

## 2. 安全与类型底线

- **[Blocker] XSS 与敏感信息保护**：
  - 是否存在未经严格净化的 `dangerouslySetInnerHTML` 或 `v-html`？
  - 是否将 Token/密钥/敏感用户隐私硬编码在前端代码或不当写入 `localStorage`？
- **[Blocker] TypeScript 类型安全**：
  - 是否新增 `as any`、`@ts-ignore`、`@ts-expect-error` 或无前置守卫的非空断言 `!` 来掩盖类型不匹配？
  - 外部 API 返回数据在关键路径上是否缺少防御性兜底（例如假设嵌套字段永远存在导致白屏）？

---

## 3. 交互完备性与渲染性能

- **[Major] 异步 UI 四态与防重**：
  - 数据加载与提交操作是否覆盖 **Loading / Empty / Error / Success** 四态？
  - 表单提交或写操作按钮是否在请求期间禁用（防重复提交）？
- **[Major] 列表 Key 与渲染性能**：
  - 动态增删/排序的列表是否错误使用数组 `index` 作为 `key`？
  - 是否存在事件监听器、`setInterval`、`ResizeObserver` 等在卸载时未清理的内存泄漏？

---

## 4. 倒金字塔下沉建议（优先交由机器拦截）

- `tsc --noEmit`（严格类型检查）
- ESLint / Biome：`react-hooks/exhaustive-deps`、`vue/no-mutating-props`、`@typescript-eslint/no-explicit-any`
- UI 回归与控制台报错检查：Playwright / Vitest + Testing Library
