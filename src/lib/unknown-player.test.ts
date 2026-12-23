import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = process.env.PP_ROOT ?? "/agent/repos/tmp-353065c95b4a4e38";

function source(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

test("an unknown live player id returns empty without a paid directory lookup", () => {
  const live = source("src/lib/nba-live.ts");
  const start = live.indexOf("async function absentLivePlayer");
  const end = live.indexOf("function teamBag");
  assert.ok(start > 0 && end > start);
  const body = live.slice(start, end);
  assert.match(body, /cachedKnownLivePlayer/);
  assert.equal(body.includes("playerDirectory"), false);
  assert.equal(body.includes("fetchGoatPlayersByIds"), false);
  assert.equal(body.includes("recentTeamIndex"), false);
  assert.equal(body.includes("activeIndex"), false);
  assert.match(source("src/app/api/analytics/route.ts"), /status: 404/);
});
