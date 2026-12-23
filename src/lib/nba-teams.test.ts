import assert from "node:assert/strict";
import test from "node:test";
import { NBA_TEAMS, isNbaDeskPlayer, isNbaMatchup, isNbaTeamAbbr, isNbaTeamId } from "./nba-teams";
import { namedPlayers, realClub } from "./nba-roster";

test("the NBA desk whitelist is exactly the 30 standard clubs", () => {
  assert.equal(NBA_TEAMS.length, 30);
  assert.deepEqual(NBA_TEAMS.map((team) => team.id), Array.from({ length: 30 }, (_, index) => index + 1));
  assert.equal(isNbaTeamAbbr("DEN"), true);
  assert.equal(isNbaTeamAbbr("OKC"), true);
  assert.equal(isNbaTeamId(1), true);
  assert.equal(isNbaTeamId(30), true);
  assert.equal(isNbaTeamId(31), false);
  assert.equal(isNbaTeamAbbr("EST"), false);
  assert.equal(realClub("SAS"), "SAS");
  assert.equal(realClub("BAR"), null);
});

test("games and players outside the 30 NBA clubs are dropped", () => {
  assert.equal(isNbaMatchup("DEN", "OKC", 8, 21), true);
  assert.equal(isNbaMatchup("DEN", "BAR", 8, 41), false);
  assert.equal(isNbaMatchup("LAL", "GSW"), true);
  assert.equal(isNbaDeskPlayer({ team: "BOS" }), true);
  assert.equal(isNbaDeskPlayer({ team: "—" }), false);
  assert.deepEqual(
    namedPlayers([
      { name: "Nikola Jokic", team: "DEN" },
      { name: "Exhibition Guard", team: "BAR" },
      { name: "Player 9", team: "DEN" },
      { name: "Past Season Wing", team: "—" },
    ]).map((player) => player.name),
    ["Nikola Jokic", "Past Season Wing"],
  );
});
