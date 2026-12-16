# TypeScript 严格类型工程实践（`typescript-strict.md`）

> 适用范围：React / Vue / NestJS / Node.js 全栈 TypeScript 项目。
> 融合提炼自 **Matt Pocock** 现代 TypeScript 工程实践，核心哲学：**“让非法状态在编译期就无法表示（Make Illegal States Unrepresentable）”**。

---

## 1. 推荐严格编译选项基线（`tsconfig.json`）

在新建项目或独立模块中，强烈建议开启：
* `"strict": true`（含 `strictNullChecks`、`noImplicitAny`）
* `"noUncheckedIndexedAccess": true`（强制数组下标和字典取值判空）
* `"noImplicitOverride": true`
* `"verbatimModuleSyntax": true`（明确区分 `import type` 与值导入，防打包冗余）

---

## 2. 零 `any` 替代矩阵

| 常见场景 | ❌ 反例 | ✅ 正例 |
| :--- | :--- | :--- |
| 未知外部数据（API / JSON / `catch (e)`） | `catch (e: any)` | `catch (e: unknown)` + `e instanceof Error` 收窄 |
| 任意键值对象 | `Record<string, any>` | `Record<string, unknown>` |
| 通用透传函数 | `function id(x: any): any` | `function id<T>(x: T): T` |
| 绕过报错强转 | `foo as any` | 修正源头类型定义或编写类型守卫 |

---

## 3. 用可辨识联合类型（Discriminated Union）建模状态机

```ts
// ❌ 反例：布尔+可选字段组合出 8 种状态，其中 5 种是非法的！
interface RequestState<T> {
  loading: boolean;
  data?: T;
  error?: string;
}

// ✅ 正例：每一种状态携带且仅携带合法字段
type RequestState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; code: string; message: string };
```

---

## 4. `switch` 穷尽检查（Exhaustiveness Check）

对联合类型/状态机做分支分发时，必须在 `default` 分支用 `never` 兜底——未来新增一种状态若漏写分支，**编译期直接红牌报错**：
```ts
function assertNever(x: never): never {
  throw new Error(`未处理的分支值: ${String(x)}`);
}
```

---

## 5. `satisfies` 运算符：既校验类型又不丢字面量推导

```ts
// ❌ 反例：写 `: Record<string, string>` 后，ROUTES.home 的类型退化为宽泛的 string，失去自动补全
const ROUTES: Record<string, string> = { home: '/', order: '/orders' };

// ✅ 正例：satisfies 既保证所有值是 string，又保留精确键名与字面量类型
const ROUTES = {
  home: '/',
  order: '/orders',
} as const satisfies Record<string, string>;
```

---

## 6. 信任边界必须做运行时校验（拒绝裸 `as` 断言）

TypeScript 类型在编译后会完全消失。**`const user = (await res.json()) as User` 没有任何运行时保护**。
* 所有跨网络边界（HTTP 入参、第三方响应、环境变量、`localStorage`）的数据，必须用 `Zod` / `Valibot` / `class-validator` 校验后再进入业务层，并直接用 `z.infer<typeof Schema>` 作为唯一类型真相源（Single Source of Truth）。

---

## 7. 品牌类型（Branded Types）防 ID 传混

当业务中同时存在 `userId: string` 和 `orderId: string` 时，极易传反参数：
```ts
type UserId = string & { readonly __brand: 'UserId' };
type OrderId = string & { readonly __brand: 'OrderId' };
// cancelOrder(orderId: OrderId, userId: UserId) -> 传反参数编译期直接报错！
```

---

## 8. 禁用隐蔽类型雷区

* **禁用无守卫非空断言 `!`**：用显式判空、`?.`、`??` 替代 `list.find(...)!.id`。
* **优先用联合字面量替代 `enum`**：`type OrderStatus = 'PENDING' | 'PAID' | 'CANCELLED'` 比 TS `enum` 更轻量、Tree-Shaking 友好且兼容 `as const`。
* **严禁悬空 Promise**：异步调用必 `await` 或显式处理异常。
