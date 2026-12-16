# Python / FastAPI 生产级编码与架构规范（`python-fastapi.md`）

> 适用范围：Python 3.10+、FastAPI、SQLAlchemy 2.0 (Async)、Pydantic v2。
> 融合提炼自 **FastAPI 官方生产实践**、**SQLAlchemy 2.0 异步避坑** 与 **Ruff 强规则集**。

---

## 快速自检清单（Top 12 红线）
1. `async def` 路由中严禁调用同步阻塞 I/O（`requests` / `time.sleep` / 同步 DB 驱动）
2. 生命周期管理用 `lifespan` 上下文管理器，禁用已废弃的 `@app.on_event`
3. SQLAlchemy 异步引擎必须配 `expire_on_commit=False`，防 `MissingGreenlet` 报错
4. 异步 ORM 严禁依赖隐式懒加载，关联查询必须显式 `selectinload` / `joinedload`
5. 入参 Schema、更新 Schema（`exclude_unset=True`）与出参 `response_model` 严格分离
6. 环境变量用 `pydantic-settings` 启动即校验（Fail Fast）
7. 严禁可变默认参数（`def f(x=[])`）与裸 `except:` 吞异常
8. 异常转换必须用 `raise ... from exc` 保留完整 traceback
9. 所有外部 HTTP / DB / Redis 调用必须配显式 `timeout` 与连接池上限
10. 关键异步后台任务（扣款/发通知/不可丢任务）用 Celery / ARQ，不用易丢任务的 `BackgroundTasks`
11. DB Session / 鉴权统一走 `Depends` + `yield` 确保异常时也释放连接
12. 禁用 `print()`，统一结构化日志 + `request_id` 透传与敏感信息脱敏

---

## 1. 异步并发铁律（防事件循环被单请求卡死）

```python
# ❌ 反例：在 async def 中调用同步阻塞库，整个 Worker 的所有并发请求全部冻结！
@router.get("/orders/{order_id}")
async def get_order(order_id: str):
    r = requests.get("https://pay.internal/query", timeout=5)  # 阻塞主事件循环！
    return r.json()

# ✅ 正例 1：全异步链路，复用应用级 httpx.AsyncClient 连接池
@router.get("/orders/{order_id}")
async def get_order(order_id: str, http: httpx.AsyncClient = Depends(get_http_client)):
    r = await http.get("https://pay.internal/query", timeout=5.0)
    r.raise_for_status()
    return r.json()

# ✅ 正例 2：若底层 SDK 只有同步版，路由直接写普通 def，FastAPI 会自动丢进线程池
@router.get("/legacy/{order_id}")
def get_legacy_order(order_id: str):
    return legacy_sync_sdk.fetch(order_id)
```

---

## 2. 应用生命周期与资源复用（`lifespan`）

不要在每次请求里新建 `httpx.AsyncClient()` 或 Redis 连接池，用 `lifespan` 在启动时初始化、退出时优雅关闭：
```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.http = httpx.AsyncClient(timeout=5.0, limits=httpx.Limits(max_connections=100))
    yield
    await app.state.http.aclose()

app = FastAPI(lifespan=lifespan)
```

---

## 3. SQLAlchemy 2.0 异步高频深坑

* **`expire_on_commit=False`**：异步模式下 `async_sessionmaker(engine, expire_on_commit=False)` 必填，否则 `await session.commit()` 后访问 `order.id` 会触发隐式同步 IO 抛出 `MissingGreenlet` 崩溃。
* **杜绝隐式懒加载与 N+1**：异步会话不支持属性隐式懒加载，查询关联对象必须在 `select()` 中显式写 `.options(selectinload(Order.items))` 或 `joinedload(...)`。
* **Session 生命周期通过 `Depends` 自动收尾**：
```python
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
```

---

## 4. Pydantic v2 边界校验与配置管理

* **出参严禁直接裸返 ORM 模型**：显式定义 `OrderResponse(BaseModel)` + `model_config = ConfigDict(from_attributes=True)`，并在路由装饰器声明 `response_model=OrderResponse`，防止泄露内部敏感列。
* **局部更新防误覆盖**：`PATCH` 更新必须使用 `data = payload.model_dump(exclude_unset=True)`，区分“用户没传该字段”与“用户故意传了 `None`”。
* **配置强校验**：使用 `pydantic_settings.BaseSettings` 在进程启动时校验 `DATABASE_URL`、`JWT_SECRET` 等必填配置。

---

## 5. `BackgroundTasks` vs 专业任务队列

* FastAPI 内置的 `BackgroundTasks` 运行在当前进程内存里——**进程重启、OOM 或发版时会直接丢失任务，且无自动重试**。
* 仅用于可容忍偶尔丢失的轻量动作（如写非关键埋点）；**凡涉及退款、发邮件、库存补偿、第三方 Webhook 回调，必须走持久化任务队列（Celery / ARQ / Dramatiq）**。

---

## 6. Python 语法与安全红线

* **禁止可变默认参数**：`def fn(items: list[str] | None = None)`（Ruff `B006`）。
* **禁止裸 `except` 与丢堆栈**：永远捕获明确异常类型，转换异常时写 `raise DomainError(...) from exc`（Ruff `E722` / `B904`）。
* **大文件上传/下载防 OOM**：严禁 `await file.read()` 一把把 500MB 文件全读进内存，必须按 chunk 流式读写（`StreamingResponse` / 分片流式落盘）并校验文件大小与真实 MIME 类型。
