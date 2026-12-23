import assert from "node:assert/strict";
import test from "node:test";
import { nbaLatestSeason, nbaQueryFloors, nbaSeasonFromClock, nbaSeasonLabel, seasonAfterEmptyCheck } from "./season";

test("December 2026 defaults the desk to the 2026-27 season", () => {
  const now = new Date("2026-12-23T04:20:00Z");
  assert.equal(nbaSeasonFromClock(now), 2026);
  assert.equal(nbaLatestSeason(now), 2026);
  assert.equal(nbaSeasonLabel(nbaLatestSeason(now)), "2026-27");
});

test("Query Lab floors scale down early in the active season and stay full later", () => {
  assert.deepEqual(nbaQueryFloors(2026, new Date("2026-10-24T16:00:00Z")), { minGames: "2", minFloor: "8" });
  assert.deepEqual(nbaQueryFloors(2026, new Date("2026-12-23T16:00:00Z")), { minGames: "22", minFloor: "20" });
  assert.deepEqual(nbaQueryFloors(2025, new Date("2026-12-23T16:00:00Z")), { minGames: "40", minFloor: "24" });
  assert.deepEqual(nbaQueryFloors(2026, new Date("2027-03-01T16:00:00Z")), { minGames: "40", minFloor: "24" });
});

test("a failed 2026 read stays on 2026 instead of falling back to 2025", () => {
  assert.equal(seasonAfterEmptyCheck(2026, "fail"), 2026);
  assert.equal(seasonAfterEmptyCheck(2026, "yes"), 2026);
  assert.equal(seasonAfterEmptyCheck(2026, "no"), 2025);
});
