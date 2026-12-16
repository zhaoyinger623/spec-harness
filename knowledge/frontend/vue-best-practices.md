# Vue 3 生产级编码与架构规范（`vue-best-practices.md`）

> 适用范围：Vue 3（`<script setup lang="ts">`）、Pinia、Nuxt 3、Vite + Vue。
> 融合提炼自 **Vue 3 官方风格指南**、**Pinia 最佳实践** 与 **Anthony Fu / Vite 生态实战经验**。

---

## 快速自检清单（Top 12 红线）
1. 严禁直接解构 `reactive` 对象（必用 `toRefs` 或优先 `ref`）
2. 严禁直接修改 `props`（含对象型 prop 内部字段）
3. 能用 `computed` 推导的值，绝不用 `watch` 手动同步
4. 异步 `watch` 必用 `onCleanup` 取消过期请求防竞态
5. `defineProps` / `defineEmits` 必须使用纯 TypeScript 类型声明
6. 解构 Pinia Store 状态必须用 `storeToRefs()`
7. Composable 内部副作用必须用 `onScopeDispose` / `onUnmounted` 自清理
8. SSR/Nuxt 严禁在模块顶层声明共享 `ref`（跨用户数据泄露）
9. 严禁未经净化的 `v-html`（XSS 红线）
10. 严禁 `v-if` 与 `v-for` 写在同一元素上
11. 大型只读数据集（如地图坐标、超大表格）使用 `shallowRef` / `markRaw` 避免深度代理开销
12. 异步视图覆盖 Loading / Empty / Error / Success 四态 + 提交防重

---

## 1. 响应式系统深度避坑

### 1.1 `ref` 优先原则与 `reactive` 两大雷区
* **默认优先使用 `ref`**（基本类型和对象都适用，整体替换 `.value = newObj` 不会断响应，且在 TS 中通过 `.value` 边界清晰）。
* **雷区 A**：直接解构 `reactive` 丢失响应式 → 改用 `toRefs(state)`。
* **雷区 B**：整体重新赋值 `let s = reactive({}); s = res` 断开代理 → 改用 `ref`。

### 1.2 大数据性能优化：`shallowRef` 与 `markRaw`
```ts
// ❌ 反例：对 10,000 条只读图表数据或 ECharts 实例做深度 Proxy 代理，严重卡顿
const chartInstance = ref<ECharts>();
const hugeRows = ref<Row[]>([]);

// ✅ 正例：非响应式第三方实例用 markRaw，整块替换的大数组用 shallowRef
const chartInstance = shallowRef<ECharts>();
chartInstance.value = markRaw(echarts.init(el.value));
const hugeRows = shallowRef<Row[]>([]);
```

---

## 2. `computed`、`watch` 与竞态清理

* **`computed` 必须纯函数无副作用**：严禁在 `computed` getter 内发起请求、修改其他 `ref` 或操作 DOM。
* **明确 `watch` 监听源，慎用 `deep: true`**：深度监听大对象性能极差，优先精准监听具体 getter：`watch(() => form.status, ...)`。
* **异步侦听必带 `onCleanup`**：
```ts
watch(orderId, (id, _old, onCleanup) => {
  const controller = new AbortController();
  onCleanup(() => controller.abort());

  fetchOrder(id, { signal: controller.signal })
    .then((res) => { order.value = res; })
    .catch((err) => {
      if (err.name !== 'AbortError') error.value = err;
    });
});
```

---

## 3. 组件通信与单向数据流

### 3.1 类型化 Props / Emits / `defineModel`
```ts
const props = withDefaults(defineProps<{
  orderId: string;
  readonly?: boolean;
}>(), { readonly: false });

const emit = defineEmits<{
  (e: 'cancel', payload: { orderId: string; reason: string }): void;
}>();

// Vue 3.4+ 双向绑定优先使用 defineModel，避免手写 modelValue + update:modelValue 样板代码
const visible = defineModel<boolean>('visible', { default: false });
```

### 3.2 `provide` / `inject` 必须使用类型化 `InjectionKey`
```ts
// ✅ 正例：避免魔法字符串键名和 any 类型
export const OrderContextKey: InjectionKey<OrderContext> = Symbol('OrderContext');
provide(OrderContextKey, context);
const ctx = inject(OrderContextKey);
```

---

## 4. Pinia 状态管理规范

* **优先 Setup Store 语法**（`defineStore('order', () => { ... })`），天然与 Composition API 和 TypeScript 对齐。
* **解构状态必用 `storeToRefs`**：
```ts
// ❌ 反例：解构普通属性会丢失响应式
const { orders, loading } = useOrderStore();

// ✅ 正例：状态与 getters 用 storeToRefs，actions 直接解构
const store = useOrderStore();
const { orders, loading } = storeToRefs(store);
const { cancelOrder } = store;
```
* **Action 内不吞异常**：Store Action 捕获错误用于重置 `loading` 状态后，应继续抛出或返回结构化结果，让页面决定如何提示用户。

---

## 5. Composable 封装与 SSR 安全

* **支持 `MaybeRefOrGetter`**：入参兼容普通值和 `ref`/`computed`，内部统一用 `toValue(input)` 读取。
* **自清理闭环**：Composable 内部注册的事件监听、`ResizeObserver`、定时器，必须在内部通过 `onScopeDispose` 销毁。
* **SSR 状态隔离**：Nuxt 3 / SSR 项目严禁在 `.ts` 模块顶层定义 `const user = ref(null)` 当全局单例（会导致 A 用户看到 B 用户数据），必须放进 Pinia 或 `useState()`。

---

## 6. 模板安全与渲染优化

* **安全**：严禁裸 `v-html`，富文本必须经 `DOMPurify.sanitize()` 净化；动态 `:href` 拒绝 `javascript:` 协议。
* **列表性能**：动态列表 `:key` 禁 `index`；超长静态列表可按需使用 `v-memo` 或虚拟滚动；避免 `v-if` 与 `v-for` 同节点混用。
* **`KeepAlive` 陷阱**：被 `<KeepAlive>` 缓存的组件不会再次触发 `onMounted`/`onUnmounted`，刷新逻辑和清理逻辑必须写在 `onActivated`/`onDeactivated`。
