# Layer 2 CR 清单 — 前端专项（React / Vue）

> 触发条件：本次 `git diff` 涉及前端 `.tsx` / `.jsx` / `.ts` / `.js` / `.vue` 文件时按需加载。
> **来源融合**：内置融合 Vercel 官方 `react-best-practices` 与 Vue/Vite 社区核心最佳实践中最致命、最普适的 Top 20% 黄金规则（零风格冲突，离线即用）。

---

## 1. 副作用、状态与竞态（Blocker 级高发区）

### React 专项
- **[Blocker] 严禁滥用 `useEffect` 做派生状态或事件回调**：
  能渲染期直接算出来的值，不要用 `useEffect + setState` 触发二次渲染与状态闪烁。
  ```tsx
  // ❌ 反例：多余的 state + useEffect 导致额外渲染和闪烁
  const [fullName, setFullName] = useState('');
  useEffect(() => { setFullName(`${first} ${last}`); }, [first, last]);

  // ✅ 正例：渲染期直接派生
  const fullName = `${first} ${last}`;
  ```
- **[Blocker] 异步请求必须防竞态与卸载泄漏**：
  `useEffect` 内发起请求或订阅时，必须带 `AbortController` / `cancelled` 清理函数，防止慢请求覆盖快请求。
  ```tsx
  // ✅ 正例：带 AbortController 清理
  useEffect(() => {
    const controller = new AbortController();
    fetchUser(id, { signal: controller.signal }).then(setUser).catch(() => {});
    return () => controller.abort();
  }, [id]);
  ```
- **[Blocker] 依赖数组完整且稳定**：
  严禁漏写依赖导致陈旧闭包，或传入每次渲染重建的对象/函数引发死循环。

### Vue 专项
- **[Blocker] 响应式破坏与 Props 越界**：
  - 严禁直接解构 `reactive` 对象（会导致响应式丢失，必须使用 `toRefs` 或直接访问属性）；
  - 严禁在子组件中直接修改 `props`（必须通过 `emit` 或 `defineModel`）。
  ```ts
  // ❌ 反例：解构后 count 失去响应式
  const { count } = reactive({ count: 0 });
  // ✅ 正例
  const state = reactive({ count: 0 });
  const { count } = toRefs(state);
  ```
- **[Blocker] 侦听器循环与异步清理**：
  `watch` / `watchEffect` 严禁相互触发形成死循环；异步侦听必须通过 `onCleanup` 取消过期请求。

---

## 2. 性能与请求瀑布流（借鉴 Vercel React Best Practices）

- **[Major] 消除串行请求瀑布流（Async Waterfall）**：
  多个无依赖关系的异步请求，必须使用 `Promise.all` / `Promise.allSettled` 并行发起，禁止无脑 `await` 串行阻塞。
  ```ts
  // ❌ 反例：串行等待两次 RTT
  const user = await fetchUser(id);
  const orders = await fetchOrders(id);

  // ✅ 正例：并行发起
  const [user, orders] = await Promise.all([fetchUser(id), fetchOrders(id)]);
  ```
- **[Major] 避免误引入巨型 Barrel 全量打包**：
  禁止从超大图标/工具桶文件做会破坏 Tree-Shaking 的全量导入；重型图表/编辑器组件应按需懒加载。
- **[Major] 列表 Key 与资源清理**：
  动态增删/排序列表禁止使用数组 `index` 作为 `key`；事件监听、`setInterval`、`ResizeObserver` 必须在组件卸载时清理。

---

## 3. 安全、类型与交互四态底线

- **[Blocker] XSS 与敏感信息保护**：
  禁止未经严格净化的 `dangerouslySetInnerHTML` / `v-html`；禁止前端硬编码密钥或把高敏信息明文存 `localStorage`。
- **[Blocker] TypeScript 零逃生舱**：
  禁止新增 `as any`、`@ts-ignore`、`@ts-expect-error` 或无守卫非空断言 `!`；外部 API 嵌套数据访问须做空值兜底防白屏。
- **[Major] 异步 UI 四态与防重提交**：
  异步列表/表单必须覆盖 **Loading / Empty / Error / Success** 四态；提交按钮在请求期间必须禁用防连点。

---

## 4. 倒金字塔下沉建议（优先交由机器拦截）

- `tsc --noEmit`（严格类型检查）
- ESLint / Biome：`react-hooks/exhaustive-deps`、`vue/no-mutating-props`、`@typescript-eslint/no-explicit-any`
- 进阶扩展：如需 Vercel 完整 70+ 条 React 性能优化规则或 Anthony Fu Vue 规范，可按需运行 `spec-harness pack auto .`
