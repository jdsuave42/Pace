import assert from "node:assert/strict";
import test from "node:test";
import { nbaLatestSeason, nbaSeasonFromClock, nbaSeasonLabel, seasonAfterEmptyCheck } from "./season";

test("December 2026 defaults the desk to the 2026-27 season", () => {
  const now = new Date("2026-12-23T04:20:00Z");
  assert.equal(nbaSeasonFromClock(now), 2026);
  assert.equal(nbaLatestSeason(now), 2026);
  assert.equal(nbaSeasonLabel(nbaLatestSeason(now)), "2026-27");
});

test("a failed 2026 read stays on 2026 instead of falling back to 2025", () => {
  assert.equal(seasonAfterEmptyCheck(2026, "fail"), 2026);
  assert.equal(seasonAfterEmptyCheck(2026, "yes"), 2026);
  assert.equal(seasonAfterEmptyCheck(2026, "no"), 2025);
});
