import crypto from 'node:crypto';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface CachedRunResult<T> {
  value: T;
  cacheHit: boolean;
  elapsedMs: number;
}

/**
 * Bounded TTL response cache with in-flight request deduplication (coalescing).
 * Eliminates duplicate Gemini calls when identical prompts are re-run or double-clicked.
 */
export class EfficiencyCache {
  private readonly store = new Map<string, CacheEntry<unknown>>();
  private readonly inFlight = new Map<string, Promise<unknown>>();
  private readonly maxEntries: number;
  private readonly ttlMs: number;

  constructor(options?: { maxEntries?: number; ttlMs?: number }) {
    this.maxEntries = options?.maxEntries ?? 80;
    this.ttlMs = options?.ttlMs ?? 10 * 60 * 1000;
  }

  public makeKey(namespace: string, payload: unknown): string {
    const normalized = JSON.stringify(payload);
    const hash = crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 24);
    return `${namespace}:${hash}`;
  }

  public async runCached<T>(
    namespace: string,
    payload: unknown,
    producer: () => Promise<T>,
    options?: { bypassCache?: boolean }
  ): Promise<CachedRunResult<T>> {
    const started = Date.now();
    const key = this.makeKey(namespace, payload);
    const now = Date.now();

    if (!options?.bypassCache) {
      const existing = this.store.get(key);
      if (existing && existing.expiresAt > now) {
        // Refresh LRU order
        this.store.delete(key);
        this.store.set(key, existing);
        return {
          value: existing.value as T,
          cacheHit: true,
          elapsedMs: Math.max(1, Date.now() - started),
        };
      }

      const pending = this.inFlight.get(key);
      if (pending) {
        const value = (await pending) as T;
        return {
          value,
          cacheHit: true,
          elapsedMs: Math.max(1, Date.now() - started),
        };
      }
    }

    const promise = producer()
      .then((value) => {
        if (this.store.size >= this.maxEntries) {
          const oldestKey = this.store.keys().next().value;
          if (oldestKey) this.store.delete(oldestKey);
        }
        this.store.set(key, {
          value,
          expiresAt: Date.now() + this.ttlMs,
        });
        return value;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    const value = await promise;
    return {
      value,
      cacheHit: false,
      elapsedMs: Math.max(1, Date.now() - started),
    };
  }

  public clear(): void {
    this.store.clear();
    this.inFlight.clear();
  }
}

/**
 * Runs an async mapper across items with bounded concurrency while preserving original order.
 */
export async function mapWithConcurrency<T, R>(
  items: readonly T[],
  concurrency: number,
  mapper: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(concurrency, items.length));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function worker(): Promise<void> {
    while (true) {
      const current = nextIndex;
      if (current >= items.length) return;
      nextIndex += 1;
      results[current] = await mapper(items[current], current);
    }
  }

  await Promise.all(Array.from({ length: limit }, () => worker()));
  return results;
}

export const serverEfficiencyCache = new EfficiencyCache({
  maxEntries: 80,
  ttlMs: 10 * 60 * 1000,
});
