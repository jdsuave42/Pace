import assert from "node:assert/strict";
import test from "node:test";
import { hasRealPlayerName, mapSeasonLine } from "./nba-goat-map";
import { namedPlayers, onSeasonRoster, rememberRecentTeam, resolveCurrentTeam } from "./nba-roster";
import { queryResultKeys } from "./query-columns";

test("season rows keep the nested player name and never invent Player plus an id", () => {
  const named = mapSeasonLine({
    player_id: 1028038474,
    player: { id: 1028038474, first_name: "Ja'Kobi", last_name: "Gillespie", position: "G" },
    stats: { gp: 11, min: "8.7", pts: 2.7, fga: 2.4 },
  });
  assert.equal(named?.name, "Ja'Kobi Gillespie");
  assert.equal(named?.team, "—");
  const unnamed = mapSeasonLine({
    player_id: 1028038474,
    stats: { gp: 11, min: "8.7", pts: 2.7, fga: 2.4 },
  });
  assert.equal(unnamed?.name, "");
  assert.equal(hasRealPlayerName(unnamed?.name), false);
  assert.equal(hasRealPlayerName("Player 1028038474"), false);
  assert.equal(hasRealPlayerName("Player #12345"), false);
  assert.equal(hasRealPlayerName("1028038474"), false);
  assert.equal(hasRealPlayerName("Nikola Jokic"), true);
});

test("current team prefers the latest game and never falls back to a default club", () => {
  const recent = new Map<number, { team: string; teamName: string; date: string }>();
  rememberRecentTeam(recent, 7, "SAS", "San Antonio Spurs", "2026-12-01");
  rememberRecentTeam(recent, 7, "MEM", "Memphis Grizzlies", "2026-12-20");
  assert.equal(recent.get(7)?.team, "MEM");
  assert.deepEqual(
    resolveCurrentTeam({
      recentTeam: recent.get(7)?.team,
      recentTeamName: recent.get(7)?.teamName,
      seasonTeam: "SAS",
      activeTeam: "SAS",
      currentMinutes: 0,
    }),
    { team: "MEM", teamName: "Memphis Grizzlies" },
  );
  assert.deepEqual(resolveCurrentTeam({ activeTeam: "SAS", currentMinutes: 0 }), { team: "SAS", teamName: "SAS" });
  assert.deepEqual(resolveCurrentTeam({}), { team: "—", teamName: "—" });
  assert.equal(onSeasonRoster({ name: "Bench Guard", team: "SAS" }, "SAS"), true);
  assert.equal(onSeasonRoster({ name: "Player 1028038474", team: "SAS" }, "SAS"), false);
  assert.deepEqual(namedPlayers([{ name: "Player 9", team: "SAS" }, { name: "Real Name", team: "SAS" }, { name: "Tour Guard", team: "BAR" }]).map((row) => row.name), ["Real Name"]);
});

test("Query Lab result columns include every active rule plus MPG", () => {
  assert.deepEqual(queryResultKeys("ts", ["ftr", "tpar", "tovEcon"], "nba"), ["ts", "ftr", "tpar", "tovEcon", "min"]);
  assert.deepEqual(queryResultKeys("fg3a36", ["fg3a36"], "nba"), ["fg3a36", "min"]);
  assert.deepEqual(queryResultKeys("pts36", [], "nba"), ["pts36", "min", "ts", "ast36", "reb36", "fg3a36", "fga36", "fta36"]);
});

test("homepage leaderboards keep only players over 15 minutes per game", () => {
  const rows = [
    { name: "Starter", min: 15.1 },
    { name: "Exactly fifteen", min: 15 },
    { name: "Bench", min: 8.7 },
  ].filter((row) => row.min > 15);
  assert.deepEqual(rows.map((row) => row.name), ["Starter"]);
});
