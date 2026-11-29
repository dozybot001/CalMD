# 给重试加上退避

网络请求偶尔失败是常态。失败后立刻重试，往往让已经过载的服务更难恢复；把每次重试的等待时间逐步拉长，才给了对方喘息的机会。最常用的做法是指数退避：第 $n$ 次重试前（$n$ 从 1 数起），等待时间的上限是

$$
t_n = \min\bigl(t_{\max},\; t_0 \cdot 2^{\,n-1}\bigr)
$$

```ts
function backoff(attempt: number, base = 200, cap = 30_000): number {
  const ceiling = Math.min(cap, base * 2 ** attempt);
  return Math.random() * ceiling; // 全抖动：在 0 和上限之间随机取值
}
```

```mermaid
flowchart LR
  A[请求失败] -- 等待 ≤ 200 ms --> B[重试 1] -- 等待 ≤ 400 ms --> C[重试 2] -- 等待 ≤ 800 ms --> D[重试 3]
```

## 一次请求的流程

```mermaid
flowchart LR
  A[发起请求] --> B{成功？}
  B -- 是 --> C[返回结果]
  B -- 否 --> D{还能重试？}
  D -- 是 --> E[等待后重试] --> A
  D -- 否 --> F[报告失败]
```

「还能重试」要同时满足三条：错误本身值得重试，重试次数没到上限，总耗时也没超过调用方给的期限。

```ts
async function withRetry<T>(run: () => Promise<T>, limit = 5): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (attempt + 1 >= limit || !isRetryable(err)) throw err;
      await sleep(backoff(attempt));
    }
  }
}
```

## 为什么要加抖动

只做指数退避还不够。一批客户端同时失败，就会在同一时刻一起重试，请求一波一波地撞向服务端。让每个客户端在区间里随机取一个等待时间，这些波峰就被摊平了：

$$
t_n \sim U\bigl(0,\; \min(t_{\max},\; t_0 \cdot 2^{\,n-1})\bigr)
$$

取 $t_0 = 200\,\text{ms}$、$t_{\max} = 30\,\text{s}$ 时，各次重试的等待时间如下。

| 第几次重试 | 等待上限 | 平均等待 |
| :--------: | -------: | -------: |
| 1 | 200 ms | 100 ms |
| 2 | 400 ms | 200 ms |
| 3 | 800 ms | 400 ms |
| 4 | 1.6 s | 0.8 s |
| 5 | 3.2 s | 1.6 s |
| 8 | 25.6 s | 12.8 s |
| 9 及以后 | 30 s | 15 s |

> [!TIP]
> 服务端返回 `429` 或 `503` 并带有 `Retry-After` 时，按它给的时间等，不要用自己算的。

## 什么时候不该重试

- 请求不是幂等的，又没有幂等键：重试可能把同一笔订单提交两次。
- 错误出在调用方：`400`、`401`、`404` 再试多少次结果都一样。
- 调用方的期限已经到了：结果就算回来也没人要。

## 上线前检查

- [x] 只重试幂等的请求，或者带上幂等键
- [x] 重试次数和总耗时都有上限
- [x] 等待时间带抖动
- [ ] 重试次数计入监控，重试激增时告警
