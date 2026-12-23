import { gunzipSync, gzipSync } from "node:zlib";

const TIMEOUT_MS = 8000;

type Packed = { z: 1; d: string; expires: number };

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
  };
  return JSON.stringify(packed);
}

export function unpackCacheValue(raw: string): { value: unknown; expires: number } | null {
  try {
    const packed = JSON.parse(raw) as Packed;
    if (!packed || packed.z !== 1 || typeof packed.d !== "string" || !Number.isFinite(packed.expires)) return null;
    const value = JSON.parse(gunzipSync(Buffer.from(packed.d, "base64")).toString("utf8")) as unknown;
    return { value, expires: packed.expires };
  } catch {
    return null;
  }
}

export async function upstashGet(key: string): Promise<{ value: unknown; expires: number } | null> {
  if (!config()) return null;
  const raw = await command(["GET", redisKey(key)]);
  if (typeof raw !== "string" || !raw) return null;
  const unpacked = unpackCacheValue(raw);
  if (!unpacked || Date.now() > unpacked.expires) return null;
  return unpacked;
}

export async function upstashMGet(keys: string[]): Promise<Array<{ key: string; value: unknown; expires: number }> | null> {
  if (!config() || !keys.length) return [];
  const raw = await command(["MGET", ...keys.map(redisKey)]);
  if (!Array.isArray(raw)) return null;
  const found: Array<{ key: string; value: unknown; expires: number }> = [];
  raw.forEach((item, index) => {
    if (typeof item !== "string" || !item) return;
    const unpacked = unpackCacheValue(item);
    if (!unpacked || Date.now() > unpacked.expires) return;
    found.push({ key: keys[index], value: unpacked.value, expires: unpacked.expires });
  });
  return found;
}

export async function upstashSet(key: string, value: unknown, expires: number): Promise<void> {
  if (!config()) return;
  const ttlMs = Math.max(1000, expires - Date.now());
  await command(["SET", redisKey(key), packCacheValue(value, expires), "PX", ttlMs]);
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
