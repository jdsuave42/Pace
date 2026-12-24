import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { externalCacheMode, upstashDelete, upstashDeletePrefix, upstashGet, upstashMarkStale, upstashMGet, upstashSet, upstashStaleMarks, type RemoteEntry } from "./upstash-cache";
import { nbaLatestSeason } from "./season";

export { externalCacheMode };

type Entry<T> = { value: T; expires: number; at?: number };
type DiskEntry = { key: string; value: unknown; expires: number; at?: number };

export type GoatPriority = "core" | "normal" | "background";

type Job = {
  priority: GoatPriority;
  run: () => Promise<unknown>;
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
};

const store = globalThis as unknown as {
  ppCache?: Map<string, Entry<unknown>>;
  ppHits?: number[];
  ppInflight?: Map<string, Promise<unknown>>;
  ppQueue?: Job[];
  ppInFlight?: number;
  ppCoreBusy?: number;
  ppLastStart?: number;
  ppPumping?: boolean;
  ppBackgroundPausedUntil?: number;
  ppDiskReady?: boolean;
  ppBackground?: Set<Promise<unknown>>;
  ppMarksAt?: number;
  ppMarks?: Map<string, number>;
};

/** Four parallel reads with a 110 ms start gap stays under the per-minute ceiling below. */
const MAX_IN_FLIGHT = 4;
const MIN_START_GAP_MS = 110;
const DISK_TTL_FLOOR = 6 * 60 * 60 * 1000;

function cacheMap(): Map<string, Entry<unknown>> {
  store.ppCache ??= new Map();
  hydrateDisk();
  return store.ppCache;
}

function inflightMap(): Map<string, Promise<unknown>> {
  store.ppInflight ??= new Map();
  return store.ppInflight;
}

function queue(): Job[] {
  store.ppQueue ??= [];
  return store.ppQueue;
}

export function cacheDir(): string {
  return process.env.PP_CACHE_DIR?.trim() || "/tmp/pace-and-pitch-cache";
}

function diskFile(key: string): string {
  return join(cacheDir(), `${createHash("sha256").update(key).digest("hex")}.json`);
}

function persistable(key: string, ttlMs: number): boolean {
  if (ttlMs >= DISK_TTL_FLOOR) return true;
  // games:, meta: and refresh: are short-lived but shared, so new server instances on Vercel
  // can serve them without calling BALLDONTLIE again.
  return /^(desk:|power:|live:|queryboard:|goat:|games:|meta:|refresh:)/.test(key);
}

function writeDisk(key: string, value: unknown, expires: number, at = Date.now()): void {
  if (typeof window !== "undefined") return;
  try {
    mkdirSync(cacheDir(), { recursive: true });
    const target = diskFile(key);
    const temp = `${target}.${process.pid}.tmp`;
    const payload: DiskEntry = { key, value, expires, at };
    writeFileSync(temp, JSON.stringify(payload));
    renameSync(temp, target);
  } catch {
    // A read-only disk must not break live reads.
  }
}

function removeDisk(key: string): void {
  try {
    unlinkSync(diskFile(key));
  } catch {
    // Missing files are already gone.
  }
}

function readDisk(key: string): Entry<unknown> | undefined {
  try {
    const parsed = JSON.parse(readFileSync(diskFile(key), "utf8")) as DiskEntry;
    if (!parsed || parsed.key !== key) return undefined;
    return { value: parsed.value, expires: parsed.expires, at: parsed.at };
  } catch {
    return undefined;
  }
}

function hydrateDisk(): void {
  if (store.ppDiskReady || typeof window !== "undefined") return;
  store.ppDiskReady = true;
  try {
    mkdirSync(cacheDir(), { recursive: true });
    for (const name of readdirSync(cacheDir())) {
      if (!name.endsWith(".json")) continue;
      try {
        const parsed = JSON.parse(readFileSync(join(cacheDir(), name), "utf8")) as DiskEntry;
        if (!parsed?.key) continue;
        store.ppCache!.set(parsed.key, { value: parsed.value, expires: parsed.expires, at: parsed.at });
      } catch {
        // Skip a corrupt cache file and keep serving the rest.
      }
    }
  } catch {
    // Memory cache still works when the disk cache cannot be read.
  }
}

function lookup<T>(key: string): Entry<unknown> | undefined {
  const memory = cacheMap().get(key);
  if (memory) return memory;
  const disk = readDisk(key);
  if (!disk) return undefined;
  cacheMap().set(key, disk);
  return disk;
}

export function cacheGet<T>(key: string): T | undefined {
  const hit = lookup<T>(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expires) return undefined;
  return hit.value as T;
}

/** Return a cached value even after its TTL, so a page can render while a refresh runs. */
export function cachePeek<T>(key: string): T | undefined {
  const hit = lookup<T>(key);
  return hit ? (hit.value as T) : undefined;
}

export function cacheFresh(key: string): boolean {
  const hit = lookup(key);
  return Boolean(hit && Date.now() <= hit.expires);
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  const expires = Date.now() + ttlMs;
  cacheMap().set(key, { value, expires, at: Date.now() });
  if (persistable(key, ttlMs)) writeDisk(key, value, expires);
  if (persistable(key, ttlMs) || ttlMs >= TTL.finished) trackBackground(upstashSet(key, value, expires));
}

/** Prefixes that go out of date together when games finish. */
const MARKED_PREFIXES = [
  "desk:",
  "avg:",
  "power:",
  "lineup:",
  "goat:/nba/v1/season_averages",
  "goat:/nba/v1/team_season_averages",
  "goat:/nba/v1/lineup_stats",
  "goat:/nba/v1/lineups",
  "goat:/v1/standings",
  "goat:/v1/games",
  "goat:/v1/stats",
] as const;
const MARKS_EVERY_MS = 30 * 1000;

function markFor(key: string): number {
  let latest = 0;
  for (const [prefix, at] of store.ppMarks ?? []) {
    if (at > latest && key.startsWith(prefix)) latest = at;
  }
  return latest;
}

/** Finished seasons never change, so a refresh leaves their boards and raw pages alone. */
function coversFinishedSeason(key: string): boolean {
  const year = /^(?:desk|avg):(\d{4})|^power:dtov:(\d{4})|[?&]seasons?(?:%5B%5D|\[\])?=(\d{4})/.exec(key);
  const season = Number(year?.[1] ?? year?.[2] ?? year?.[3]);
  return Number.isInteger(season) && season > 0 && season < nbaLatestSeason();
}

function applyMark(key: string, entry: Entry<unknown>): Entry<unknown> {
  const mark = markFor(key);
  if (!mark || (entry.at ?? 0) > mark || entry.expires <= mark || coversFinishedSeason(key)) return entry;
  return { ...entry, expires: mark };
}

/** Learn what other server instances marked out of date, at most twice a minute. */
async function syncMarks(): Promise<void> {
  if (Date.now() - (store.ppMarksAt ?? 0) < MARKS_EVERY_MS) return;
  await dedupe("stale-marks", async () => {
    const marks = await upstashStaleMarks(MARKED_PREFIXES);
    if (!marks) return;
    store.ppMarksAt = Date.now();
    store.ppMarks ??= new Map();
    for (const [prefix, at] of marks) {
      if (at <= (store.ppMarks.get(prefix) ?? 0)) continue;
      store.ppMarks.set(prefix, at);
      for (const [key, entry] of cacheMap()) {
        if (key.startsWith(prefix)) cacheMap().set(key, applyMark(key, entry));
      }
    }
  });
}

/** A shared board without its list is damaged. Ignore it so the board is rebuilt. */
function usable(key: string, value: unknown): boolean {
  const list = /^(desk|queryboard):/.test(key) ? "players" : /^power:/.test(key) ? "teams" : null;
  return !list || Array.isArray((value as Record<string, unknown> | null)?.[list]);
}

function adoptRemote(key: string, remote: RemoteEntry): void {
  if (!usable(key, remote.value)) return;
  const local = cacheMap().get(key);
  if (local && (local.at ?? 0) > remote.at) return;
  cacheMap().set(key, applyMark(key, { value: remote.value, expires: remote.expires, at: remote.at }));
}

/** Pull one Upstash entry into memory when this process has no fresh copy. */
export async function cacheHydrate(key: string): Promise<void> {
  if (externalCacheMode() !== "upstash") return;
  await syncMarks();
  if (cacheFresh(key)) return;
  const remote = await upstashGet(key);
  if (remote) adoptRemote(key, remote);
}

export async function cacheHydrateMany(keys: string[]): Promise<void> {
  if (externalCacheMode() !== "upstash" || !keys.length) return;
  await syncMarks();
  for (let index = 0; index < keys.length; index += 8) {
    const slice = keys.slice(index, index + 8);
    let rows = await upstashMGet(slice);
    if (!rows) rows = await upstashMGet(slice);
    if (!rows) {
      for (const key of slice) {
        const remote = await upstashGet(key);
        if (remote) adoptRemote(key, remote);
      }
      continue;
    }
    for (const row of rows) adoptRemote(row.key, row);
  }
}

export async function cacheSetAndWait<T>(key: string, value: T, ttlMs: number): Promise<void> {
  const expires = Date.now() + ttlMs;
  cacheMap().set(key, { value, expires, at: Date.now() });
  if (persistable(key, ttlMs)) writeDisk(key, value, expires);
  if (persistable(key, ttlMs) || ttlMs >= TTL.finished) await upstashSet(key, value, expires);
}

export function cacheDelete(key: string): void {
  cacheMap().delete(key);
  removeDisk(key);
  void upstashDelete(key);
}

export function cacheDeletePrefix(prefix: string): void {
  for (const key of [...cacheMap().keys()]) {
    if (key.startsWith(prefix)) cacheDelete(key);
  }
  void upstashDeletePrefix(prefix);
}

/**
 * Mark entries stale without throwing them away. Pages keep serving the old value through
 * cachePeek while a refresh rebuilds it, so nobody ever sees an empty board.
 */
export function cacheExpire(key: string): void {
  const hit = cacheMap().get(key);
  if (!hit) return;
  const expires = Date.now() - 1;
  cacheMap().set(key, { ...hit, expires });
  if (readDisk(key)) writeDisk(key, hit.value, expires, hit.at ?? 0);
}

export async function cacheExpirePrefixAsync(prefix: string): Promise<void> {
  for (const key of [...cacheMap().keys()]) {
    if (key.startsWith(prefix) && !coversFinishedSeason(key)) cacheExpire(key);
  }
  // The shared copy stays readable. Other instances see the mark, keep serving, and rebuild behind it.
  const at = Date.now();
  store.ppMarks ??= new Map();
  store.ppMarks.set(prefix, at);
  await upstashMarkStale(prefix, at);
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
    await sleep(200);
  }
  return false;
}

export function pauseBackground(ms = 60_000): void {
  store.ppBackgroundPausedUntil = Math.max(store.ppBackgroundPausedUntil ?? 0, Date.now() + ms);
}

export function backgroundPausedUntil(): number {
  return store.ppBackgroundPausedUntil ?? 0;
}

export function goatQueueState(): { inFlight: number; queued: number; backgroundPausedUntil: number } {
  return {
    inFlight: store.ppInFlight ?? 0,
    queued: queue().length,
    backgroundPausedUntil: backgroundPausedUntil(),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function coreWaiting(): boolean {
  return (store.ppCoreBusy ?? 0) > 0 || queue().some((job) => job.priority === "core");
}

function nextJob(): Job | undefined {
  const jobs = queue();
  const coreIndex = jobs.findIndex((job) => job.priority === "core");
  if (coreIndex >= 0) return jobs.splice(coreIndex, 1)[0];
  if (coreWaiting()) {
    const normalIndex = jobs.findIndex((job) => job.priority === "normal");
    if (normalIndex >= 0) return jobs.splice(normalIndex, 1)[0];
    return undefined;
  }
  if (Date.now() < backgroundPausedUntil()) {
    const normalIndex = jobs.findIndex((job) => job.priority === "normal");
    if (normalIndex >= 0) return jobs.splice(normalIndex, 1)[0];
    return undefined;
  }
  return jobs.shift();
}

async function pump(): Promise<void> {
  if (store.ppPumping) return;
  store.ppPumping = true;
  try {
    while ((store.ppInFlight ?? 0) < MAX_IN_FLIGHT) {
      const job = nextJob();
      if (!job) break;
      const gap = MIN_START_GAP_MS - (Date.now() - (store.ppLastStart ?? 0));
      if (gap > 0) await sleep(gap);
      while (!takeUpstreamSlot()) await sleep(250);
      if ((store.ppInFlight ?? 0) >= MAX_IN_FLIGHT) {
        queue().unshift(job);
        break;
      }
      store.ppLastStart = Date.now();
      store.ppInFlight = (store.ppInFlight ?? 0) + 1;
      if (job.priority === "core") store.ppCoreBusy = (store.ppCoreBusy ?? 0) + 1;
      void job.run().then(job.resolve, job.reject).finally(() => {
        store.ppInFlight = Math.max(0, (store.ppInFlight ?? 1) - 1);
        if (job.priority === "core") {
          store.ppCoreBusy = Math.max(0, (store.ppCoreBusy ?? 1) - 1);
          store.ppCoreBusy = Math.max(store.ppCoreBusy, 0);
        }
        void pump();
      });
    }
  } finally {
    store.ppPumping = false;
    if ((store.ppInFlight ?? 0) < MAX_IN_FLIGHT && queue().length) {
      const blockedOnBackground = queue().every((job) => job.priority === "background") && (coreWaiting() || Date.now() < backgroundPausedUntil());
      if (!blockedOnBackground) void pump();
      else if (Date.now() < backgroundPausedUntil()) {
        const wait = Math.min(1000, backgroundPausedUntil() - Date.now());
        setTimeout(() => void pump(), Math.max(50, wait));
      }
    }
  }
}

/** Run one BALLDONTLIE call through the shared paced queue. */
export function enqueueGoat<T>(priority: GoatPriority, work: () => Promise<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    queue().push({
      priority,
      run: work as () => Promise<unknown>,
      resolve: resolve as (value: unknown) => void,
      reject,
    });
    void pump();
  });
}

/** Share one in-flight promise so public traffic never double-fetches the same key. */
export function dedupe<T>(key: string, work: () => Promise<T>): Promise<T> {
  const pending = inflightMap().get(key);
  if (pending) return pending as Promise<T>;
  const next = work().finally(() => {
    inflightMap().delete(key);
  });
  inflightMap().set(key, next);
  trackBackground(next);
  return next;
}

function backgroundSet(): Set<Promise<unknown>> {
  store.ppBackground ??= new Set();
  return store.ppBackground;
}

/** Remember work that outlives a response, so a serverless function can wait for it. */
export function trackBackground<T>(work: Promise<T>): Promise<T> {
  const tracked = work.catch(() => undefined);
  backgroundSet().add(tracked);
  void tracked.finally(() => backgroundSet().delete(tracked));
  return work;
}

/**
 * Wait for background refreshes started by this request (and any others on this instance) to
 * finish, up to maxMs. Routes call this through Next's after(), which keeps a Vercel function
 * alive after the response has been sent.
 */
export async function settleBackground(maxMs = 55_000): Promise<void> {
  const deadline = Date.now() + maxMs;
  while (Date.now() < deadline) {
    const pending = [...backgroundSet()];
    if (!pending.length && !queue().length && !(store.ppInFlight ?? 0)) return;
    const left = deadline - Date.now();
    await Promise.race([Promise.allSettled(pending), sleep(Math.min(left, pending.length ? left : 250))]);
  }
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
  finished: 90 * 24 * 60 * 60 * 1000,
};
