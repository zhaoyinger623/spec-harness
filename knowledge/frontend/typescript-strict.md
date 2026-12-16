# TypeScript 严格类型实践（`typescript-strict.md`）

> 适用范围：React / Vue / NestJS / Node.js 等所有 TypeScript 项目。
> 融合提炼自 **Matt Pocock** 现代 TypeScript 工程实践，核心目标是**“让非法状态在编译期就无法表示”**。

---

## 1. 零 `any` 原则与正确替代方案

`any` 会像病毒一样关闭整条调用链的类型检查。任何想写 `any` 的地方，按以下优先级替代：

| 场景 | ❌ 错误写法 | ✅ 正确替代 |
| :--- | :--- | :--- |
| 未知外部输入（API/JSON/`catch`） | `data: any` | `data: unknown` + 类型守卫 / Zod 校验 |
| 通用字典对象 | `obj: any` | `Record<string, unknown>` |
| 泛型透传 | `fn(x: any): any` | `fn<T>(x: T): T` |
| 临时断言绕过报错 | `x as any` | 先收窄类型，或重构数据结构 |

---

## 2. 用“可辨识联合类型”替代一坨可选字段

当一个对象在不同状态下有不同字段时，**严禁把所有字段都标成 `?`（optional）**，必须用可辨识联合类型（Discriminated Union）让编译器强制穷尽检查。

```ts
// ❌ 反例：可能同时出现 loading: true 且 error 有值、data 也有值的非法状态
interface AsyncState<T> {
  loading: boolean;
  data?: T;
  error?: string;
}

// ✅ 正例：物理上不可能出现非法状态组合
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string };
```

---

## 3. 穷尽检查（Exhaustiveness Checking）

对状态机或枚举做 `switch` 分支处理时，在 `default` 分支用 `never` 兜底——未来如果新增了一个状态但漏写了分支，**编译期直接报错**。

```ts
function getStatusLabel(status: 'PENDING' | 'PAID' | 'CANCELLED'): string {
  switch (status) {
    case 'PENDING': return '待支付';
    case 'PAID': return '已支付';
    case 'CANCELLED': return '已取消';
    default: {
      const _exhaustive: never = status;
      throw new Error(`未处理的状态: ${String(_exhaustive)}`);
    }
  }
}
```

---

## 4. 外部边界必须做运行时校验

TypeScript 的类型在编译成 JS 后会被完全擦除。**`as User` 只是在骗编译器，不会在运行时校验任何字段！**
所有跨越信任边界的数据（HTTP 入参、第三方 API 响应、`localStorage`、环境变量），必须用 `Zod` / `class-validator` / 显式类型守卫校验后再进入核心逻辑。

---

## 5. 拒绝危险的非空断言 `!` 与悬空 Promise

* **禁用无守卫的 `!`**：用 `if (!user) return;` 或可选链 `?.` + 空值合并 `??` 替代 `user!.name`。
* **开启 `noUncheckedIndexedAccess` 思维**：数组下标 `arr[0]` 和字典 `map[key]` 在运行时可能是 `undefined`，访问前必须判空。
* **严禁悬空 Promise**：每个异步调用必须 `await`、显式 `return` 或挂载 `.catch()`，防止未捕获的 Promise Rejection 静默吞错或搞崩进程。
