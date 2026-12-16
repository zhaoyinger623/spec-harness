# Vue 3 编码与架构最佳实践（`vue-best-practices.md`）

> 适用范围：Vue 3（`<script setup lang="ts">`）、Nuxt 3、Vite + Vue 项目。
> 融合提炼自 **Vue 3 官方风格指南** 与 **Anthony Fu / Vite 生态实践**，聚焦响应式安全、Composable 复用与单向数据流。

---

## 1. 响应式系统三大高发陷阱

### 陷阱 A：直接解构 `reactive` 丢失响应式
```ts
// ❌ 反例：解构出的 count 只是普通数字，视图不会更新
const { count } = reactive({ count: 0 });

// ✅ 正例：使用 toRefs 或优先使用 ref
const state = reactive({ count: 0 });
const { count } = toRefs(state);
```

### 陷阱 B：直接替换整个 `reactive` 对象断开引用
```ts
// ❌ 反例：原响应式代理引用断开
let list = reactive<Order[]>([]);
list = await fetchOrders();

// ✅ 正例：整体替换场景一律使用 ref
const list = ref<Order[]>([]);
list.value = await fetchOrders();
```

### 陷阱 C：用 `watch` 代替 `computed`
能通过已有响应式数据推导出来的值，**一律用 `computed`**，严禁在 `watch` 里手动同步另一个 `ref`（易引发循环触发和多余渲染）。

---

## 2. 侦听器竞态清理与生命周期安全

异步 `watch` / `watchEffect` 必须使用 `onCleanup`（或 Vue 3.5+ `onWatcherCleanup`）取消过期请求；定时器、全局事件监听必须在 `onUnmounted` 中销毁。

```ts
// ✅ 正例：带 onCleanup 取消过期请求
watch(orderId, (id, _old, onCleanup) => {
  const controller = new AbortController();
  onCleanup(() => controller.abort());

  fetchOrderDetail(id, { signal: controller.signal })
    .then((res) => { detail.value = res; })
    .catch((err) => {
      if (err.name !== 'AbortError') error.value = err;
    });
});
```

---

## 3. 单向数据流与类型化 Props / Emits

* **严禁子组件直接修改 `props`**（包括修改对象类型 prop 的内部字段）。双向绑定场景使用 `defineModel()` 或标准的 `props + emit`。
* **`defineProps` 与 `defineEmits` 必须使用 TypeScript 类型声明**，禁止裸数组 `defineProps(['id', 'status'])`。

```ts
// ✅ 正例：清晰的类型化 Props 与 Emits
const props = defineProps<{
  orderId: string;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'cancel', orderId: string): void;
}>();
```

---

## 4. Composable（`useXxx`）封装规范

* **单一职责 + 接受 `MaybeRefOrGetter`**：让 Composable 同时支持普通值和 `ref`/`computed`，用 `toValue()` 统一取值。
* **内部清理自闭环**：Composable 内部注册的监听器、定时器，必须在内部通过 `onScopeDispose` / `onUnmounted` 自动清理，不能指望调用方记得手动销毁。
* **避免隐式全局状态**：跨组件共享的业务状态放 Pinia Store；不要在 Composable 文件顶层随手声明模块级 `ref` 当全局状态（SSR 下会导致跨用户数据污染）。

---

## 5. 模板安全与渲染性能

* **严禁未经净化的 `v-html`**：确需渲染富文本必须先经 `DOMPurify` 清洗，否则直接构成 XSS 漏洞。
* **避免 `v-if` 与 `v-for` 同元素混用**：先用 `computed` 过滤列表再循环。
* **大列表稳定 `key`**：严禁在动态列表中使用 `index` 做 `:key`。
* **异步四态与防重提交**：页面/弹窗必须完整处理 Loading / Empty / Error / Success 四态，提交按钮请求中必须 `:disabled="submitting"`。

---

## 6. 可下沉为机器硬护栏的规则

* `vue-tsc --noEmit`（模板 + TS 联合类型检查）
* ESLint：`vue/no-mutating-props`、`vue/no-use-v-if-with-v-for`、`vue/no-v-html`、`vue/require-v-for-key`
