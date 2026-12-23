import assert from "node:assert/strict";
import test from "node:test";
import { normalizeSearchText, playerMatchesQuery, playersForSelectedName, suggestPlayers } from "./player-search";
import { nbaSeasonFromClock } from "./season";
import { mapSeasonLine } from "./nba-goat-map";

test("player search matches partial and full names without regard to case", () => {
  const jokic = { name: "Nikola Jokic", team: "DEN" };
  assert.equal(playerMatchesQuery(jokic, "jok"), true);
  assert.equal(playerMatchesQuery(jokic, "NIKOLA JOKIC"), true);
  assert.equal(playerMatchesQuery(jokic, "jokic den"), true);
  assert.equal(playerMatchesQuery(jokic, "tatum"), false);
});

test("curly apostrophes, missing punctuation, and accents still match the stored name", () => {
  const gillespie = { name: "Ja'Kobi Gillespie", team: "TOR" };
  const jokic = { name: "Nikola Jokić", team: "DEN" };
  const doncic = { name: "Luka Dončić", team: "LAL" };
  assert.equal(normalizeSearchText("Ja’kobi"), "ja'kobi");
  assert.equal(playerMatchesQuery(gillespie, "Ja’kobi"), true);
  assert.equal(playerMatchesQuery(gillespie, "Ja'Kobi"), true);
  assert.equal(playerMatchesQuery(gillespie, "Jakobi"), true);
  assert.equal(playerMatchesQuery(gillespie, "Ja’kobi Gillespie"), true);
  assert.equal(playerMatchesQuery(jokic, "Jokić"), true);
  assert.equal(playerMatchesQuery(doncic, "Doncic"), true);
  assert.equal(playerMatchesQuery({ name: "Nikola Jokic", team: "DEN" }, "Jokić"), true);
});

test("typing Ja ranks first-name prefixes ahead of last-name and substring matches", () => {
  const pool = [
    { name: "Nikola Jokić", team: "DEN" },
    { name: "Jaime Jaquez Jr.", team: "MIA" },
    { name: "Jaren Jackson Jr.", team: "MEM" },
    { name: "Ja Morant", team: "MEM" },
    { name: "Jalen Brunson", team: "NYK" },
    { name: "Ja'Kobi Gillespie", team: "TOR" },
    { name: "Trae Young", team: "ATL" },
  ];
  assert.deepEqual(
    suggestPlayers(pool, "Ja", 8).map((player) => player.name),
    ["Ja Morant", "Ja'Kobi Gillespie", "Jaime Jaquez Jr.", "Jalen Brunson", "Jaren Jackson Jr."],
  );
});

test("selecting a suggested player keeps that exact name on the board", () => {
  const pool = [
    { name: "Ja'Kobi Gillespie", team: "TOR" },
    { name: "Ja Morant", team: "MEM" },
    { name: "Nikola Jokic", team: "DEN" },
  ];
  const picked = suggestPlayers(pool, "Ja’kobi", 10)[0];
  assert.equal(picked?.name, "Ja'Kobi Gillespie");
  assert.deepEqual(playersForSelectedName(pool, picked?.name ?? "").map((player) => player.name), ["Ja'Kobi Gillespie"]);
  assert.equal(playerMatchesQuery(pool[0], picked?.name ?? ""), true);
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
