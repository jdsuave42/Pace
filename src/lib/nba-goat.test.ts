import assert from "node:assert/strict";
import test from "node:test";
import {
  dueSyncSlot,
  isFinalGame,
  mapSeasonLine,
  newlyFinalIds,
  normalizePos,
  parseMin,
  shiftDate,
} from "./nba-goat-map";
import { buildNbaRows } from "./metrics";
import type { NbaRaw } from "./types";

test("season averages map GOAT base fields into a player line", () => {
  const line = mapSeasonLine({
    player: { id: 246, first_name: "Nikola", last_name: "Jokic", position: "C" },
    team: { abbreviation: "DEN", full_name: "Denver Nuggets" },
    stats: {
      gp: 70,
      min: "34.5",
      pts: 26.4,
      reb: 12.1,
      ast: 9.0,
      stl: 1.4,
      blk: 0.7,
      tov: 3.1,
      oreb: 2.4,
      dreb: 9.7,
      fgm: 10.1,
      fga: 17.8,
      fg3m: 1.2,
      fg3a: 3.1,
      ftm: 5.0,
      fta: 6.1,
      pf: 2.4,
    },
  });
  assert.ok(line);
  assert.equal(line?.id, "bdl-246");
  assert.equal(line?.name, "Nikola Jokic");
  assert.equal(line?.team, "DEN");
  assert.equal(line?.gp, 70);
  assert.equal(line?.min, 34.5);
  assert.equal(line?.tov, 3.1);
});

test("live rows compute rates and do not invent tracking figures", () => {
  const raw: NbaRaw = {
    id: "bdl-1",
    name: "Live Guard",
    team: "DEN",
    teamName: "Denver Nuggets",
    pos: "G",
    gp: 40,
    min: 30,
    pts: 18,
    reb: 4,
    ast: 6,
    stl: 1,
    blk: 0.3,
    tov: 2,
    oreb: 0.5,
    dreb: 3.5,
    fgm: 6.5,
    fga: 14,
    fg3m: 2,
    fg3a: 6,
    ftm: 3,
    fta: 3.5,
    pf: 2,
  };
  const built = buildNbaRows([raw], "live", { live: true });
  const player = built.players[0];
  assert.ok(player.values.ts > 0.5);
  assert.equal(player.values.boxNet, undefined);
  assert.equal(player.values.potAst36, undefined);
  assert.equal(player.values.rimDiff, undefined);
  assert.equal(player.values.drbPct, undefined);
  assert.equal(player.percentiles.drbPct, undefined);
  assert.ok(player.values.tovEcon > 0.8);
  assert.equal(Math.round(player.values.fg3a36 * 10) / 10, 7.2);
  assert.equal(Math.round(player.values.fga36 * 10) / 10, 16.8);
  assert.equal(Math.round(player.values.fta36 * 10) / 10, 4.2);
  const fallback = buildNbaRows([raw], "sample");
  assert.equal(fallback.players[0].values.boxNet, undefined);
  assert.equal(fallback.players[0].values.potAst36, undefined);
  assert.equal(fallback.players[0].values.stopPct, undefined);
});

test("Final detection uses status_state and skips already ingested games", () => {
  assert.equal(isFinalGame({ status: "Final", status_state: "final" }), true);
  assert.equal(isFinalGame({ status: "7:30 pm", status_state: "scheduled" }), false);
  assert.deepEqual(
    newlyFinalIds(
      [
        { id: 11, status_state: "final" },
        { id: 12, status_state: "in_progress" },
        { id: 13, status: "Final" },
      ],
      [11],
    ),
    [13],
  );
  assert.equal(shiftDate("2026-12-23", -1), "2026-12-22");
  assert.equal(parseMin("21:30"), 21.5);
});

test("scheduled full sync is due at 3:30 AM ET and 9:30 AM ET", () => {
  const morning = new Date("2026-12-23T08:30:00Z");
  const lateMorning = new Date("2026-12-23T14:30:00Z");
  const before = new Date("2026-12-23T08:00:00Z");
  assert.equal(dueSyncSlot(before, {}), null);
  assert.equal(dueSyncSlot(morning, {}), "0330");
  assert.equal(dueSyncSlot(morning, { "0330": "2026-12-23" }), null);
  assert.equal(dueSyncSlot(lateMorning, { "0330": "2026-12-23" }), "0930");
  assert.equal(dueSyncSlot(lateMorning, { "0330": "2026-12-23", "0930": "2026-12-23" }), null);
});

test("positions collapse to guard, forward or center whatever form the feed uses", () => {
  assert.equal(normalizePos("G-F"), "G");
  assert.equal(normalizePos("SG"), "G");
  assert.equal(normalizePos("PG"), "G");
  assert.equal(normalizePos("SF"), "F");
  assert.equal(normalizePos("PF"), "F");
  assert.equal(normalizePos("Forward-Center"), "F");
  assert.equal(normalizePos("C"), "C");
  assert.equal(normalizePos(""), "—");
  assert.equal(normalizePos("X"), "—");
});
