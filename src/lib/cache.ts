type Entry<T> = { value: T; expires: number };

const store = globalThis as unknown as {
  ppCache?: Map<string, Entry<unknown>>;
  ppHits?: number[];
  ppInflight?: Map<string, Promise<unknown>>;
};

function cacheMap(): Map<string, Entry<unknown>> {
  store.ppCache ??= new Map();
  return store.ppCache;
}

function inflightMap(): Map<string, Promise<unknown>> {
  store.ppInflight ??= new Map();
  return store.ppInflight;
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

/** Return a cached value even after its TTL, so a page can render while a refresh runs. */
export function cachePeek<T>(key: string): T | undefined {
  const hit = cacheMap().get(key);
  return hit ? (hit.value as T) : undefined;
}

export function cacheFresh(key: string): boolean {
  const hit = cacheMap().get(key);
  return Boolean(hit && Date.now() <= hit.expires);
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  cacheMap().set(key, { value, expires: Date.now() + ttlMs });
}

export function cacheDelete(key: string): void {
  cacheMap().delete(key);
}

export function cacheDeletePrefix(prefix: string): void {
  for (const key of cacheMap().keys()) {
    if (key.startsWith(prefix)) cacheMap().delete(key);
  }
}

/** Stay under BALLDONTLIE GOAT's 600 requests per minute. */
export const GOAT_MAX_PER_MIN = 540;

export function takeUpstreamSlot(maxPerMin = GOAT_MAX_PER_MIN): boolean {
  const now = Date.now();
  store.ppHits = (store.ppHits ?? []).filter((t) => now - t < 60_000);
  if (store.ppHits.length >= maxPerMin) return false;
  store.ppHits.push(now);
  return true;
}

export async function waitForUpstreamSlot(maxWaitMs = 12_000): Promise<boolean> {
  const started = Date.now();
  while (Date.now() - started < maxWaitMs) {
    if (takeUpstreamSlot()) return true;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  return false;
}

/** Share one in-flight promise so public traffic never double-fetches the same key. */
export function dedupe<T>(key: string, work: () => Promise<T>): Promise<T> {
  const pending = inflightMap().get(key);
  if (pending) return pending as Promise<T>;
  const next = work().finally(() => {
    inflightMap().delete(key);
  });
  inflightMap().set(key, next);
  return next;
}

export const TTL = {
  games: 150 * 1000,
  directory: 24 * 60 * 60 * 1000,
  averages: 6 * 60 * 60 * 1000,
  lineups: 6 * 60 * 60 * 1000,
  plays: 6 * 60 * 60 * 1000,
  box: 6 * 60 * 60 * 1000,
  history: 7 * 24 * 60 * 60 * 1000,
  career: 365 * 24 * 60 * 60 * 1000,
};
