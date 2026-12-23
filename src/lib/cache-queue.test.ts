import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { cacheExpirePrefixAsync, cacheFresh, cachePeek, cacheSet, enqueueGoat, goatQueueState, pauseBackground, settleBackground, trackBackground, TTL } from "./cache";

test("BALLDONTLIE queue keeps at most four requests in flight and spaces starts", async () => {
  let inFlight = 0;
  let maxInFlight = 0;
  const starts: number[] = [];
  await Promise.all(Array.from({ length: 8 }, () => enqueueGoat("core", async () => {
    starts.push(Date.now());
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 40));
    inFlight -= 1;
  })));
  assert.ok(maxInFlight <= 4, `max in flight ${maxInFlight}`);
  const gaps = starts.slice(1).map((start, index) => start - starts[index]);
  assert.ok(gaps.every((gap) => gap >= 100), `start gaps ${gaps.join(",")}`);
  assert.equal(goatQueueState().inFlight, 0);
});

test("background jobs wait while a core read is queued or running", async () => {
  const order: string[] = [];
  const core = enqueueGoat("core", async () => {
    order.push("core-start");
    await new Promise((resolve) => setTimeout(resolve, 80));
    order.push("core-end");
  });
  const background = enqueueGoat("background", async () => {
    order.push("background");
  });
  await Promise.all([core, background]);
  assert.deepEqual(order, ["core-start", "core-end", "background"]);
});

test("disk cache returns the last snapshot after memory is cleared", () => {
  const dir = mkdtempSync(join(tmpdir(), "pp-cache-"));
  process.env.PP_CACHE_DIR = dir;
  const store = globalThis as unknown as { ppCache?: Map<string, unknown>; ppDiskReady?: boolean };
  store.ppCache = undefined;
  store.ppDiskReady = false;
  cacheSet("desk:2026:rs", { season: 2026 }, TTL.averages);
  store.ppCache = undefined;
  store.ppDiskReady = false;
  assert.deepEqual(cachePeek("desk:2026:rs"), { season: 2026 });
});

test("pausing background work records a future resume time", () => {
  pauseBackground(60_000);
  assert.ok(goatQueueState().backgroundPausedUntil > Date.now());
});

test("expiring a board keeps the last value for readers while marking it stale", async () => {
  cacheSet("desk:test-expire:rs", { players: [1, 2, 3] }, TTL.averages);
  assert.equal(cacheFresh("desk:test-expire:rs"), true);
  await cacheExpirePrefixAsync("desk:test-expire");
  assert.equal(cacheFresh("desk:test-expire:rs"), false);
  assert.deepEqual(cachePeek("desk:test-expire:rs"), { players: [1, 2, 3] });
});

test("settling background work waits for tracked refreshes and stops at its limit", async () => {
  let finished = false;
  void trackBackground(new Promise<void>((resolve) => setTimeout(() => {
    finished = true;
    resolve();
  }, 60)));
  await settleBackground(2_000);
  assert.equal(finished, true);
  void trackBackground(new Promise<void>(() => undefined));
  const started = Date.now();
  await settleBackground(150);
  assert.ok(Date.now() - started < 1_000, "settle should stop at its limit");
});
