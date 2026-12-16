# React 生产级编码与架构规范（`react-best-practices.md`）

> 适用范围：React 18 / 19、Next.js、Vite + React。
> 融合提炼自 **Vercel `react-best-practices`**、**React 官方心智模型** 与大型前端生产排障经验。

---

## 快速自检清单（Top 12 红线）
1. 无依赖异步请求必须 `Promise.all` 并发，禁止串行瀑布流
2. 派生状态在渲染期直接算，禁止 `useEffect + setState`
3. 异步 Effect 必配 `AbortController` / cleanup，防止竞态覆盖
4. 用户事件触发的写操作放事件回调，不靠 `useEffect` 监听状态发请求
5. 动态列表 `key` 必须稳定唯一，严禁使用数组 `index`
6. 服务端状态交给 TanStack Query / SWR，不手写缓存同步
7. 布尔属性超过 4 个改用 Compound Components 组合模式
8. 长列表（> 100 项）必须虚拟滚动，重型组件必须懒加载
9. 严禁在组件内部定义子组件（每次渲染销毁重建 DOM）
10. `useMemo` / `useCallback` 只用于真正昂贵计算或传给 `React.memo` 子组件
11. 异步视图必须覆盖 Loading / Empty / Error / Success 四态 + 提交防重
12. 页面与高风险模块必须包 `ErrorBoundary`

---

## 1. 数据获取与消除瀑布流（Waterfalls）

### 1.1 并发发起无依赖请求
```tsx
// ❌ 反例：串行等待 3 次网络往返
const user = await fetchUser(id);
const orders = await fetchOrders(id);
const perms = await fetchPermissions(id);

// ✅ 正例：并发发起
const [user, orders, perms] = await Promise.all([
  fetchUser(id),
  fetchOrders(id),
  fetchPermissions(id),
]);
```

### 1.2 服务端状态与客户端状态分离
* **服务端状态**（接口数据、分页、缓存、轮询、重试）：使用 TanStack Query / SWR 管理，避免手写 `loading/error/data` 三件套导致缓存脏读与重复请求。
* **URL 状态**（筛选条件、页码、排序、Tab）：优先存进 URL Query Params，保证刷新不丢失、链接可分享。
* **纯 UI 状态**（弹窗开关、输入框草稿）：留在最近组件内部 `useState`。

---

## 2. `useEffect` 严格边界（防竞态、死循环与多余渲染）

### 2.1 禁止用 `useEffect` 计算派生状态
```tsx
// ❌ 反例：多触发一次无意义渲染且首帧闪烁
const [total, setTotal] = useState(0);
useEffect(() => {
  setTotal(items.reduce((s, i) => s + i.price, 0));
}, [items]);

// ✅ 正例：渲染期直接计算
const total = useMemo(() => items.reduce((s, i) => s + i.price, 0), [items]);
```

### 2.2 禁止用 `useEffect` 重置切换账号/详情时的表单状态
```tsx
// ❌ 反例：先用旧状态渲染一帧，再在 Effect 里重置
useEffect(() => { setDraft(user.bio); }, [user.id]);

// ✅ 正例：通过稳定的 key 让 React 原生重置子树状态
<ProfileEditor key={user.id} initialBio={user.bio} />
```

### 2.3 异步 Effect 必配清理与防竞态
```tsx
useEffect(() => {
  const controller = new AbortController();
  setState({ status: 'loading' });
  fetchOrder(orderId, { signal: controller.signal })
    .then((data) => setState({ status: 'success', data }))
    .catch((err) => {
      if (err.name !== 'AbortError') setState({ status: 'error', message: err.message });
    });
  return () => controller.abort();
}, [orderId]);
```

### 2.4 定时器与全局事件监听必须防陈旧闭包并销毁
* 在 `setInterval` / `window.addEventListener` 内更新状态时，使用函数式更新 `setCount((c) => c + 1)`，并在 cleanup 中 `clearInterval` / `removeEventListener`。

---

## 3. 组件设计与防反模式

### 3.1 严禁在组件函数体内定义子组件
```tsx
// ❌ 反例：父组件每次重渲染都会创建全新函数引用，导致 InnerInput 每次卸载重挂、光标丢失！
function Parent() {
  const InnerInput = () => <input />;
  return <InnerInput />;
}

// ✅ 正例：提升到模块顶层
function InnerInput() { return <input />; }
function Parent() { return <InnerInput />; }
```

### 3.2 组合模式替代 Boolean Prop 爆炸
当组件出现超过 4 个形态开关（`showHeader`、`isCompact`、`hasBorder`、`footerAlign`），改用复合组件（`Card.Header` / `Card.Body` / `Card.Footer`）或 `children` 插槽。

### 3.3 状态更新保持不可变（Immutability）
严禁直接 `items.push(x); setItems(items)`（引用未变，React 不会重渲染）；一律返回新数组/新对象或使用 Immer。

---

## 4. 渲染性能与打包体积

* **拒绝无效的 `useMemo` / `useCallback`**：对简单字符串拼接、普通原生 DOM 事件回调加 `useCallback` 反而增加内存与对比开销；仅在**昂贵计算**或**传递给 `React.memo` 子组件 / Effect 依赖项**时使用。
* **状态向下移动（Push State Down）**：高频变化的状态（如鼠标 hover 坐标、搜索输入框、倒计时）单独拆成小组件，避免拖累整页大树重渲染。
* **重型依赖按需懒加载**：图表（ECharts）、富文本编辑器、代码编辑器、PDF 预览必须通过 `React.lazy(() => import(...))` + `<Suspense>` 拆包。
* **超大列表虚拟化**：渲染超过 100 条复杂卡片/表格行时，引入虚拟滚动（如 `@tanstack/react-virtual`）。
* **高频输入防抖与并发渲染**：搜索过滤场景使用 `useDeferredValue` 或防抖（Debounce），保持输入不卡顿。

---

## 5. 表单、错误边界与 SSR 水合安全

* **受控与非受控不可混用**：`<input value={val ?? ''} />` 严禁在 `undefined` 和字符串之间切换。
* **防重复提交**：所有写操作按钮请求中必须 `disabled={isSubmitting}`。
* **SSR / Next.js 水合一致性**：严禁在首帧渲染中直接依赖 `window`、`localStorage`、`Date.now()` 或 `Math.random()` 决定 DOM 结构，否则必然触发 Hydration Mismatch。
* **错误边界兜底**：路由级和高风险业务区块必须包裹 `ErrorBoundary`，提供友好降级 UI 与上报钩子。
