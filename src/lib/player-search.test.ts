import assert from "node:assert/strict";
import test from "node:test";
import { playerMatchesQuery } from "./player-search";
import { nbaSeasonFromClock } from "./season";
import { mapSeasonLine } from "./nba-goat-map";

test("player search matches partial and full names without regard to case", () => {
  const jokic = { name: "Nikola Jokic", team: "DEN" };
  assert.equal(playerMatchesQuery(jokic, "jok"), true);
  assert.equal(playerMatchesQuery(jokic, "NIKOLA JOKIC"), true);
  assert.equal(playerMatchesQuery(jokic, "jokic den"), true);
  assert.equal(playerMatchesQuery(jokic, "tatum"), false);
});

test("December 2026 asks BALLDONTLIE for the 2026 season", () => {
  assert.equal(nbaSeasonFromClock(new Date("2026-12-23T04:20:00Z")), 2026);
  assert.equal(nbaSeasonFromClock(new Date("2026-06-15T16:00:00Z")), 2025);
});

test("season averages still map when the row only has player_id and games_played", () => {
  const line = mapSeasonLine({
    player_id: 246,
    stats: { games_played: 12, minutes: "31.5", pts: 24, fga: 16 },
  });
  assert.equal(line?.id, "bdl-246");
  assert.equal(line?.gp, 12);
  assert.equal(line?.min, 31.5);
});
