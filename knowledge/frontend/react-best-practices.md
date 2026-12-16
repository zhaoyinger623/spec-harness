# React 编码与架构最佳实践（`react-best-practices.md`）

> 适用范围：React 18 / 19、Next.js、Vite + React 项目。
> 融合提炼自 **Vercel `react-best-practices`** 与生产级前端工程实践；严格剔除纯格式偏好（服从团队 Layer 1），聚焦性能、正确性与可维护性。

---

## 1. 消除请求瀑布流（Async Waterfall）

多个互不依赖的数据请求严禁串行 `await`，必须并发发起。

```tsx
// ❌ 反例：串行请求，总耗时 = T1 + T2 + T3
const user = await fetchUser(userId);
const orders = await fetchOrders(userId);
const stats = await fetchStats(userId);

// ✅ 正例：并发发起，总耗时 = max(T1, T2, T3)
const [user, orders, stats] = await Promise.all([
  fetchUser(userId),
  fetchOrders(userId),
  fetchStats(userId),
]);
```

---

## 2. `useEffect` 铁律：只用于“同步外部系统”

**绝大多数 `useEffect` 都是多余的。** 以下两类场景严禁使用 `useEffect`：
1. **派生状态（Derived State）**：能从现有 `props` / `state` 算出来的值，直接在渲染期计算（必要时用 `useMemo`），严禁 `useEffect + setState`。
2. **用户事件触发的动作**：提交表单、点击按钮发请求，直接写在事件处理函数里，不要靠监听 state 变化在 `useEffect` 里发请求。

```tsx
// ❌ 反例：多余的 state + useEffect 导致二次渲染与闪烁
const [filtered, setFiltered] = useState<Item[]>([]);
useEffect(() => {
  setFiltered(items.filter((i) => i.active));
}, [items]);

// ✅ 正例：渲染期直接派生
const filtered = useMemo(() => items.filter((i) => i.active), [items]);
```

### 异步 Effect 必须防竞态与卸载泄漏
```tsx
// ✅ 正例：使用 AbortController 取消过期请求，防止慢请求覆盖快请求
useEffect(() => {
  const controller = new AbortController();
  setLoading(true);
  fetchDetail(id, { signal: controller.signal })
    .then((data) => setDetail(data))
    .catch((err) => {
      if (err.name !== 'AbortError') setError(err);
    })
    .finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
  return () => controller.abort();
}, [id]);
```

---

## 3. 组件组合模式（防 Boolean Prop 爆炸）

当一个通用组件开始出现 `isCompact`、`hasHeader`、`showFooter`、`isReadOnly` 等 5 个以上布尔开关时，说明抽象方向错了——改用**复合组件（Compound Components）**或 `children` 插槽组合。

```tsx
// ❌ 反例：布尔开关爆炸，难以维护
<Card title="订单" showBadge badgeText="待支付" hasFooter footerAlign="right" />

// ✅ 正例：清晰组合，天然可扩展
<Card>
  <Card.Header>
    <span>订单</span>
    <Badge>待支付</Badge>
  </Card.Header>
  <Card.Footer align="right">...</Card.Footer>
</Card>
```

---

## 4. 状态分层与渲染性能

* **状态最小化与就近放置**：只在真正共享的最小公共父组件提升状态；服务端缓存数据优先交给专业数据层（TanStack Query / SWR），不要手写一堆 `useState + useEffect` 维护缓存与重试。
* **列表 `key` 铁律**：涉及增删、排序、筛选的列表，严禁使用数组 `index` 作为 `key`（会导致输入框错位、状态串台）。
* **避免巨型桶文件全量引入**：对图标库、图表库、富文本编辑器等重型依赖，优先精确路径导入或 `React.lazy` 动态懒加载，避免首屏 Bundle 膨胀。

---

## 5. 交互四态与错误边界

* **异步四态完备**：所有异步数据视图必须显式处理 `Loading`（骨架屏/加载态）、`Empty`（空状态引导）、`Error`（明确错误提示 + 重试按钮）、`Success`。
* **防重复提交**：所有写操作按钮（创建/支付/取消/删除）在请求 `pending` 期间必须置灰 `disabled` 并展示加载态。
* **错误边界隔离**：页面级与高风险模块（图表、第三方嵌入式组件）应包裹 `ErrorBoundary`，防止局部异常导致整页白屏。

---

## 6. 可下沉为机器硬护栏的规则

* `tsc --noEmit`（严格类型检查）
* ESLint：`react-hooks/rules-of-hooks`、`react-hooks/exhaustive-deps`、`@typescript-eslint/no-explicit-any`
