type Entry<T> = { value: T; expires: number };

const store = globalThis as unknown as {
  ppCache?: Map<string, Entry<unknown>>;
  ppHits?: number[];
};

function cacheMap(): Map<string, Entry<unknown>> {
  store.ppCache ??= new Map();
  return store.ppCache;
}

export function cacheGet<T>(key: string): T | undefined {
  const hit = cacheMap().get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expires) {
    cacheMap().delete(key);
    return undefined;
  }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  cacheMap().set(key, { value, expires: Date.now() + ttlMs });
}

/** Stay under the free-tier ceiling of 5 upstream requests per minute. */
export function takeUpstreamSlot(maxPerMin = 4): boolean {
  const now = Date.now();
  store.ppHits = (store.ppHits ?? []).filter((t) => now - t < 60_000);
  if (store.ppHits.length >= maxPerMin) return false;
  store.ppHits.push(now);
  return true;
}

export const TTL = {
  games: 10 * 60 * 1000,
  directory: 24 * 60 * 60 * 1000,
  averages: 6 * 60 * 60 * 1000,
};
