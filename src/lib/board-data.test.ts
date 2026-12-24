import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { cacheExpirePrefixAsync, cacheFresh, cacheHydrate, cachePeek, cacheSetAndWait, TTL } from "./cache";
import { buildNbaRows } from "./metrics";
import { goatPages } from "./nba-goat";
import type { NbaRaw } from "./types";

process.env.PP_CACHE_DIR = mkdtempSync(join(tmpdir(), "pp-board-"));

function line(id: number, over: Partial<NbaRaw> = {}): NbaRaw {
  return {
    id: `bdl-${id}`, name: `Player ${id}x`, team: "LAL", teamName: "Los Angeles Lakers", pos: "G", gp: 30, min: 28,
    pts: 10 + id / 10, reb: 4, ast: 3, stl: 1, blk: 0.5, tov: 1.5, oreb: 1, dreb: 3, fgm: 4, fga: 9, fg3m: 1, fg3a: 3, ftm: 1, fta: 2, pf: 2, ...over,
  };
}

test("a rate with no attempts is missing, not zero", () => {
  const { players } = buildNbaRows([line(1, { fg3m: 0, fg3a: 0, tov: 0 }), line(2, { pts: 0, fgm: 0, fga: 0, fg3m: 0, fg3a: 0, ftm: 0, fta: 0 })]);
  assert.equal("fg3Pct" in players[0].values, false);
  assert.equal("astTo" in players[0].values, false);
  assert.ok(players[0].values.ts > 0);
  assert.equal("ts" in players[1].values, false);
});

test("percentiles rank regular players only and never a tiny pool", () => {
  const regulars = Array.from({ length: 30 }, (_, index) => line(index + 1));
  const cameo = line(99, { gp: 1, min: 2, pts: 6, fgm: 2, fga: 2, fg3m: 2, fg3a: 2 });
  const extras = { "bdl-1": { creationFreq: 0.4 } };
  const { players } = buildNbaRows([...regulars, cameo], "", { extras });
  assert.equal(players[30].percentiles.ts, undefined);
  assert.equal(players[29].percentiles.pts36, 97);
  assert.equal(players[0].percentiles.creationFreq, undefined);
  assert.equal(players[0].values.creationFreq, 0.4);
});

test("a list with a failed page is reported as missing, then completes from saved pages", async () => {
  const realFetch = globalThis.fetch;
  const key = process.env.BALLDONTLIE_API_KEY;
  process.env.BALLDONTLIE_API_KEY = "test";
  let broken = true;
  const calls: string[] = [];
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    if (!url.includes("cursor=")) return Response.json({ data: [{ id: 1 }], meta: { next_cursor: 7 } });
    return broken ? new Response("no", { status: 400 }) : Response.json({ data: [{ id: 2 }], meta: {} });
  }) as typeof fetch;
  try {
    assert.equal(await goatPages("/nba/v1/season_averages/general?season=2026&type=base"), null);
    broken = false;
    assert.deepEqual(await goatPages("/nba/v1/season_averages/general?season=2026&type=base"), [{ id: 1 }, { id: 2 }]);
    assert.equal(calls.filter((url) => !url.includes("cursor=")).length, 1);
  } finally {
    globalThis.fetch = realFetch;
    if (key == null) delete process.env.BALLDONTLIE_API_KEY;
    else process.env.BALLDONTLIE_API_KEY = key;
  }
});

test("a new server instance still gets the last board after another one marks it out of date", async () => {
  const realFetch = globalThis.fetch;
  const redis = new Map<string, string>();
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  globalThis.fetch = (async (_input: unknown, init?: RequestInit) => {
    const [name, ...args] = JSON.parse(String(init?.body)) as string[];
    if (name === "SET") redis.set(args[0], String(args[1]));
    if (name === "GET") return Response.json({ result: redis.get(args[0]) ?? null });
    if (name === "MGET") return Response.json({ result: args.map((item) => redis.get(item) ?? null) });
    return Response.json({ result: "OK" });
  }) as typeof fetch;
  const store = globalThis as unknown as { ppCache?: unknown; ppDiskReady?: boolean; ppMarks?: unknown; ppMarksAt?: number };
  const newInstance = () => {
    process.env.PP_CACHE_DIR = mkdtempSync(join(tmpdir(), "pp-board-"));
    store.ppCache = undefined;
    store.ppDiskReady = false;
    store.ppMarks = undefined;
    store.ppMarksAt = 0;
  };
  try {
    newInstance();
    await cacheSetAndWait("desk:2099:rs", { players: [1] }, TTL.averages);
    await cacheSetAndWait("desk:2098:rs", { season: 2098 }, TTL.averages);
    await cacheSetAndWait("desk:2001:rs", { players: [2] }, TTL.averages);
    await new Promise((resolve) => setTimeout(resolve, 5));
    await cacheExpirePrefixAsync("desk:");
    newInstance();
    await cacheHydrate("desk:2099:rs");
    assert.deepEqual(cachePeek("desk:2099:rs"), { players: [1] });
    assert.equal(cacheFresh("desk:2099:rs"), false);
    await cacheHydrate("desk:2098:rs");
    assert.equal(cachePeek("desk:2098:rs"), undefined, "a damaged board is ignored");
    await cacheHydrate("desk:2001:rs");
    assert.equal(cacheFresh("desk:2001:rs"), true, "finished seasons stay current");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await cacheSetAndWait("desk:2099:rs", { players: [3] }, TTL.averages);
    newInstance();
    await cacheHydrate("desk:2099:rs");
    assert.equal(cacheFresh("desk:2099:rs"), true, "a rebuilt board is current again");
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
  }
});
