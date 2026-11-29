# Retry with backoff

Network calls fail now and then. Retrying at once tends to make an overloaded service harder to recover; waiting a little longer before each retry gives it room to breathe. The usual way is exponential backoff: before the $n$-th retry (counting from 1), the wait is at most

$$
t_n = \min\bigl(t_{\max},\; t_0 \cdot 2^{\,n-1}\bigr)
$$

```ts
function backoff(attempt: number, base = 200, cap = 30_000): number {
  const ceiling = Math.min(cap, base * 2 ** attempt);
  return Math.random() * ceiling; // full jitter: between 0 and the bound
}
```

```mermaid
flowchart LR
  A[Request fails] -- wait ≤ 200 ms --> B[Retry 1] -- wait ≤ 400 ms --> C[Retry 2] -- wait ≤ 800 ms --> D[Retry 3]
```

## The life of one request

```mermaid
flowchart LR
  A[Send request] --> B{Succeeded?}
  B -- yes --> C[Return result]
  B -- no --> D{Retry allowed?}
  D -- yes --> E[Wait, then retry] --> A
  D -- no --> F[Report failure]
```

A retry is allowed only when three things hold: the error is worth retrying, the attempt limit has not been reached, and the caller's deadline has not passed.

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

## Why add jitter

Exponential backoff alone is not enough. Clients that fail together retry together, and their requests reach the server in waves. Letting each client pick a random wait inside the interval flattens those waves:

$$
t_n \sim U\bigl(0,\; \min(t_{\max},\; t_0 \cdot 2^{\,n-1})\bigr)
$$

With $t_0 = 200\,\text{ms}$ and $t_{\max} = 30\,\text{s}$, the waits look like this.

| Retry | Upper bound | Average wait |
| :---: | ----------: | -----------: |
| 1 | 200 ms | 100 ms |
| 2 | 400 ms | 200 ms |
| 3 | 800 ms | 400 ms |
| 4 | 1.6 s | 0.8 s |
| 5 | 3.2 s | 1.6 s |
| 8 | 25.6 s | 12.8 s |
| 9 and later | 30 s | 15 s |

> [!TIP]
> When the server answers `429` or `503` with a `Retry-After` header, wait as long as it says instead of using your own number.

## When not to retry

- The request is not idempotent and carries no idempotency key: a retry may place the same order twice.
- The caller is at fault: `400`, `401` and `404` return the same answer however often you ask.
- The caller's deadline has passed: nobody is waiting for the result any more.

## Before shipping

- [x] Retry only idempotent requests, or send an idempotency key
- [x] Cap both the number of retries and the total time
- [x] Add jitter to every wait
- [ ] Count retries in monitoring and alert when they surge
