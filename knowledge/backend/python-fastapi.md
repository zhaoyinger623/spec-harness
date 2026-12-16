# Python / FastAPI 生产级编码规范（`python-fastapi.md`）

> 适用范围：Python 3.10+、FastAPI / SQLAlchemy / Pydantic v2。
> 融合提炼自 **FastAPI 官方最佳实践**、**Ruff 静态分析规则集** 与生产级异步服务避坑指南。

---

## 1. 异步并发铁律：严禁在 `async def` 里跑同步阻塞 I/O

FastAPI 的 `async def` 运行在主事件循环（Event Loop）上。只要里面调用了一次 `requests.get()`、`time.sleep()` 或同步数据库驱动，**整个进程的所有并发请求都会被卡死**！

```python
# ❌ 反例：在 async 函数里调用同步阻塞请求，卡死整个事件循环
@router.get("/orders/{order_id}")
async def get_order(order_id: str):
    resp = requests.get("https://pay.internal/status", timeout=5)  # 阻塞！
    return resp.json()

# ✅ 正例：使用异步客户端 httpx.AsyncClient + 显式超时
@router.get("/orders/{order_id}")
async def get_order(order_id: str):
    async with httpx.AsyncClient(timeout=5.0) as client:
        resp = await client.get("https://pay.internal/status")
        resp.raise_for_status()
        return resp.json()
```
*(若依赖库只有同步版本，把路由声明为普通 `def`，让 FastAPI 自动丢进线程池执行。)*

---

## 2. Pydantic v2 强校验与出参脱敏

* **入参/出参分离**：严禁直接把 SQLAlchemy ORM 模型作为响应直接吐给前端，必须定义独立的 `ResponseModel`（配 `response_model=...`），防止意外泄露密码哈希或内部审计字段。
* **防 Mass Assignment**：更新接口只允许使用显式声明可改字段的 `UpdateSchema`，并用 `payload.model_dump(exclude_unset=True)` 做局部更新。

---

## 3. Python 高频语法雷区（必须物理拦截）

### 雷区 A：可变默认参数（Ruff `B006`）
```python
# ❌ 反例：默认 list 在函数定义时只创建一次，所有调用共享并互相污染！
def add_tag(tag: str, tags: list[str] = []) -> list[str]: ...

# ✅ 正例
def add_tag(tag: str, tags: list[str] | None = None) -> list[str]:
    result = [] if tags is None else list(tags)
    result.append(tag)
    return result
```

### 雷区 B：裸 `except` 吞异常（Ruff `E722` / `B904`）
* 严禁写 `except: pass` 或 `except Exception: return None` 静默吞掉异常；
* 转换异常时必须使用 `raise HTTPException(...) from exc` 保留原始堆栈链。

---

## 4. 依赖注入（`Depends`）、资源释放与连接池

* **鉴权与 DB Session 通过 `Depends` 注入**：路由函数不手动 `SessionLocal()`，用 `yield` 依赖确保请求结束后无论成功失败都 `close()` 连接。
* **外部调用强制超时**：所有 HTTP、Redis、DB、MQ 调用必须显式设置 `timeout`，禁止无限期挂起耗尽 Worker。
* **结构化日志**：使用 `logging` / `structlog` 输出带 `request_id` 的结构化日志，严禁残留 `print()`，严禁把 Token/密码/手机号打进日志。

---

## 5. 可下沉为机器硬护栏的规则

* `ruff check .`（启用 `E, F, B, ASYNC, S, UP, E722`，见 `rules/ruff-guardrails.toml`）
* `mypy .` 或 `pyright`（严格类型检查）
* `pytest`（覆盖权限越权、边界输入与异步并发场景）
