import { gunzipSync, gzipSync } from "node:zlib";

const TIMEOUT_MS = 8000;

/** `at` is when the value was written. Entries written before it existed read as 0, the oldest. */
type Packed = { z: 1; d: string; expires: number; at?: number };
export type RemoteEntry = { value: unknown; expires: number; at: number };

/** Built boards outlive their TTL here, so a new server instance can show the last one while it rebuilds. */
const STALE_GRACE_MS = 3 * 24 * 60 * 60 * 1000;

function servesStale(key: string): boolean {
  return /^(desk:|power:|lineup:)/.test(key);
}

function config(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim() ?? "";
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim() ?? "";
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

export function externalCacheMode(): "upstash" | "local" {
  return config() ? "upstash" : "local";
}

function redisKey(key: string): string {
  return `pp:${key}`;
}

async function command(args: Array<string | number>): Promise<unknown> {
  const settings = config();
  if (!settings) return null;
  try {
    const response = await fetch(settings.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { result?: unknown };
    return body.result ?? null;
  } catch {
    return null;
  }
}

export function packCacheValue(value: unknown, expires: number): string {
  const packed: Packed = {
    z: 1,
    d: gzipSync(Buffer.from(JSON.stringify(value))).toString("base64"),
    expires,
    at: Date.now(),
  };
  return JSON.stringify(packed);
}

export function unpackCacheValue(raw: string): RemoteEntry | null {
  try {
    const packed = JSON.parse(raw) as Packed;
    if (!packed || packed.z !== 1 || typeof packed.d !== "string" || !Number.isFinite(packed.expires)) return null;
    const value = JSON.parse(gunzipSync(Buffer.from(packed.d, "base64")).toString("utf8")) as unknown;
    return { value, expires: packed.expires, at: packed.at ?? 0 };
  } catch {
    return null;
  }
}

export async function upstashGet(key: string): Promise<RemoteEntry | null> {
  if (!config()) return null;
  const raw = await command(["GET", redisKey(key)]);
  if (typeof raw !== "string" || !raw) return null;
  const unpacked = unpackCacheValue(raw);
  if (!unpacked || (Date.now() > unpacked.expires && !servesStale(key))) return null;
  return unpacked;
}

export async function upstashMGet(keys: string[]): Promise<Array<RemoteEntry & { key: string }> | null> {
  if (!config() || !keys.length) return [];
  const raw = await command(["MGET", ...keys.map(redisKey)]);
  if (!Array.isArray(raw)) return null;
  const found: Array<RemoteEntry & { key: string }> = [];
  raw.forEach((item, index) => {
    if (typeof item !== "string" || !item) return;
    const unpacked = unpackCacheValue(item);
    if (!unpacked || (Date.now() > unpacked.expires && !servesStale(keys[index]))) return;
    found.push({ key: keys[index], ...unpacked });
  });
  return found;
}

export async function upstashSet(key: string, value: unknown, expires: number): Promise<void> {
  if (!config()) return;
  const ttlMs = Math.max(1000, expires - Date.now()) + (servesStale(key) ? STALE_GRACE_MS : 0);
  await command(["SET", redisKey(key), packCacheValue(value, expires), "PX", ttlMs]);
}

/** Record that every entry under a prefix written before now is out of date. */
export async function upstashMarkStale(prefix: string, at: number): Promise<void> {
  if (!config()) return;
  await command(["SET", redisKey(`stale:${prefix}`), at, "PX", 7 * 24 * 60 * 60 * 1000]);
}

/** When each prefix was last marked out of date. Null when the shared cache could not be read. */
export async function upstashStaleMarks(prefixes: readonly string[]): Promise<Map<string, number> | null> {
  if (!config()) return new Map();
  const raw = await command(["MGET", ...prefixes.map((prefix) => redisKey(`stale:${prefix}`))]);
  if (!Array.isArray(raw)) return null;
  return new Map(prefixes.map((prefix, index) => [prefix, Number(raw[index]) || 0]));
}

export async function upstashDelete(key: string): Promise<void> {
  if (!config()) return;
  await command(["DEL", redisKey(key)]);
}

export async function upstashDeletePrefix(prefix: string): Promise<void> {
  if (!config()) return;
  let cursor = "0";
  do {
    const result = await command(["SCAN", cursor, "MATCH", `${redisKey(prefix)}*`, "COUNT", 100]);
    if (!Array.isArray(result) || result.length < 2) return;
    cursor = String(result[0] ?? "0");
    const keys = Array.isArray(result[1]) ? result[1].map(String) : [];
    if (keys.length) await command(["DEL", ...keys]);
  } while (cursor !== "0");
}
