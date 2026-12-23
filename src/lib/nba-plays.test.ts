import assert from "node:assert/strict";
import test from "node:test";
import { dtovInfluence } from "./dtov";
import { luckAdjust, parseGamePlays, ratesFromBox } from "./nba-play-engine";
import {
  clockSeconds,
  coverageOf,
  isClutchPlay,
  isGarbagePlay,
  passTurnoversAreExposed,
  type GoatGameLineup,
  type GoatPlay,
} from "./nba-plays";
import { ridgeRapm } from "./nba-rapm";

test("play clocks accept M:SS and decimal seconds", () => {
  assert.equal(clockSeconds("4:45"), 285);
  assert.equal(clockSeconds("53.4"), 53.4);
  assert.equal(clockSeconds(null), null);
});

test("garbage time and clutch use period, clock, and score margin", () => {
  assert.equal(isGarbagePlay({ period: 4, clock: "5:30", home_score: 110, away_score: 88 }), true);
  assert.equal(isGarbagePlay({ period: 3, clock: "1:00", home_score: 90, away_score: 60 }), false);
  assert.equal(isClutchPlay({ period: 4, clock: "2:10", home_score: 101, away_score: 99 }), true);
  assert.equal(isClutchPlay({ period: 4, clock: "8:00", home_score: 101, away_score: 99 }), false);
});

test("documented made-shot text is a make, and unlabeled turnovers do not expose PASSTOV%", () => {
  const plays: GoatPlay[] = [
    { order: 1, type: "Fade Away Jump Shot", text: "Luka Doncic makes 13-foot two point shot", shooting_play: true, scoring_play: true, score_value: 2 },
    { order: 2, type: "Turnover", text: "Luka Doncic turnover" },
  ];
  const coverage = coverageOf(plays);
  assert.equal(coverage.makes, 1);
  assert.equal(coverage.turnovers, 1);
  assert.equal(passTurnoversAreExposed(coverage), false);
});

function lineup(id: number, teamId: number, starter: boolean, name: string): GoatGameLineup {
  const [first, last] = name.split(" ");
  return { starter, player: { id, first_name: first, last_name: last, team_id: teamId }, team: { id: teamId } };
}

test("starters plus substitution text rebuild the on-court five", () => {
  const lineups: GoatGameLineup[] = [
    ...[1, 2, 3, 4, 5].map((id) => lineup(id, 8, true, `Home Player${id}`)),
    lineup(6, 8, false, "Home Player6"),
    ...[11, 12, 13, 14, 15].map((id) => lineup(id, 14, true, `Away Player${id}`)),
  ];
  const plays: GoatPlay[] = [
    { order: 1, period: 1, clock: "12:00", home_score: 0, away_score: 0, type: "Jumpball", text: "Home Player1 vs. Away Player11" },
    { order: 2, period: 1, clock: "11:40", home_score: 2, away_score: 0, type: "Layup", text: "Home Player1 makes layup", shooting_play: true, scoring_play: true, score_value: 2, team: { id: 8 }, participants: [1] },
    { order: 3, period: 1, clock: "11:20", home_score: 2, away_score: 0, type: "Layup", text: "Away Player11 misses layup", shooting_play: true, scoring_play: false, team: { id: 14 }, participants: [11] },
    { order: 4, period: 1, clock: "11:18", home_score: 2, away_score: 0, type: "Defensive Rebound", text: "Home Player5 defensive rebound", team: { id: 8 }, participants: [5] },
    { order: 5, period: 1, clock: "11:00", home_score: 2, away_score: 0, type: "Turnover", text: "Home Player2 bad pass turnover", team: { id: 8 }, participants: [2] },
    { order: 6, period: 1, clock: "10:40", home_score: 2, away_score: 1, type: "Free Throw", text: "Away Player12 makes free throw", shooting_play: true, scoring_play: true, score_value: 1, team: { id: 14 }, participants: [12] },
    { order: 7, period: 1, clock: "10:20", home_score: 2, away_score: 1, type: "Substitution", text: "Home Player6 enters the game for Home Player1", team: { id: 8 } },
    { order: 8, period: 1, clock: "10:00", home_score: 5, away_score: 1, type: "Jump Shot", text: "Home Player6 makes three point shot", shooting_play: true, scoring_play: true, score_value: 3, team: { id: 8 }, participants: [6] },
  ];
  const parsed = parseGamePlays({ gameId: 99, homeId: 8, awayId: 14, plays, lineups });
  assert.equal(parsed.ok, true, parsed.reason);
  const after = parsed.segments.find((segment) => segment.homePlayers.includes("bdl-6"));
  assert.ok(after);
  assert.equal(after?.homePlayers.includes("bdl-1"), false);
  const rates = ratesFromBox(after!.home, after!.away, after!.seconds);
  assert.ok(rates && rates.oEfg > 0);
});

test("parsed plays populate the six lineup four-factor rates", () => {
  const lineups: GoatGameLineup[] = [
    ...[1, 2, 3, 4, 5].map((id) => lineup(id, 8, true, `Home Player${id}`)),
    lineup(6, 8, false, "Home Player6"),
    ...[11, 12, 13, 14, 15].map((id) => lineup(id, 14, true, `Away Player${id}`)),
  ];
  const plays: GoatPlay[] = [
    { order: 1, period: 1, clock: "12:00", home_score: 0, away_score: 0, type: "Jumpball", text: "Home Player1 vs. Away Player11" },
    { order: 2, period: 1, clock: "11:40", home_score: 2, away_score: 0, type: "Layup", text: "Home Player1 makes layup", shooting_play: true, scoring_play: true, score_value: 2, team: { id: 8 }, participants: [1] },
    { order: 3, period: 1, clock: "11:20", home_score: 2, away_score: 0, type: "Layup", text: "Away Player11 misses layup", shooting_play: true, scoring_play: false, team: { id: 14 }, participants: [11] },
    { order: 4, period: 1, clock: "11:18", home_score: 2, away_score: 0, type: "Defensive Rebound", text: "Home Player5 defensive rebound", team: { id: 8 }, participants: [5] },
    { order: 5, period: 1, clock: "11:00", home_score: 2, away_score: 0, type: "Turnover", text: "Home Player2 bad pass turnover", team: { id: 8 }, participants: [2] },
    { order: 6, period: 1, clock: "10:40", home_score: 2, away_score: 1, type: "Free Throw", text: "Away Player12 makes free throw", shooting_play: true, scoring_play: true, score_value: 1, team: { id: 14 }, participants: [12] },
    { order: 7, period: 1, clock: "10:20", home_score: 2, away_score: 1, type: "Substitution", text: "Home Player6 enters the game for Home Player1", team: { id: 8 } },
    { order: 8, period: 1, clock: "10:00", home_score: 5, away_score: 1, type: "Jump Shot", text: "Home Player6 makes three point shot", shooting_play: true, scoring_play: true, score_value: 3, team: { id: 8 }, participants: [6] },
    { order: 9, period: 1, clock: "9:40", home_score: 5, away_score: 1, type: "Free Throw", text: "Home Player6 makes free throw", shooting_play: true, scoring_play: true, score_value: 1, team: { id: 8 }, participants: [6] },
  ];
  const parsed = parseGamePlays({ gameId: 100, homeId: 8, awayId: 14, plays, lineups });
  assert.equal(parsed.ok, true, parsed.reason);
  const home = parsed.segments.reduce((box, segment) => ({
    ...box,
    fga: box.fga + segment.home.fga,
    fta: box.fta + segment.home.fta,
    dreb: box.dreb + segment.home.dreb,
  }), { fga: 0, fta: 0, dreb: 0 });
  const rates = ratesFromBox(
    parsed.segments.reduce((box, segment) => ({
      pts: box.pts + segment.home.pts,
      fgm: box.fgm + segment.home.fgm,
      fga: box.fga + segment.home.fga,
      fg3m: box.fg3m + segment.home.fg3m,
      fg3a: box.fg3a + segment.home.fg3a,
      ftm: box.ftm + segment.home.ftm,
      fta: box.fta + segment.home.fta,
      tov: box.tov + segment.home.tov,
      oreb: box.oreb + segment.home.oreb,
      dreb: box.dreb + segment.home.dreb,
      passTov: box.passTov + segment.home.passTov,
      liveTov: box.liveTov + segment.home.liveTov,
      offFoulsDrawn: box.offFoulsDrawn + segment.home.offFoulsDrawn,
      ownMissReb: box.ownMissReb + segment.home.ownMissReb,
      teamMissReb: box.teamMissReb + segment.home.teamMissReb,
    }), { pts: 0, fgm: 0, fga: 0, fg3m: 0, fg3a: 0, ftm: 0, fta: 0, tov: 0, oreb: 0, dreb: 0, passTov: 0, liveTov: 0, offFoulsDrawn: 0, ownMissReb: 0, teamMissReb: 0 }),
    parsed.segments.reduce((box, segment) => ({
      pts: box.pts + segment.away.pts,
      fgm: box.fgm + segment.away.fgm,
      fga: box.fga + segment.away.fga,
      fg3m: box.fg3m + segment.away.fg3m,
      fg3a: box.fg3a + segment.away.fg3a,
      ftm: box.ftm + segment.away.ftm,
      fta: box.fta + segment.away.fta,
      tov: box.tov + segment.away.tov,
      oreb: box.oreb + segment.away.oreb,
      dreb: box.dreb + segment.away.dreb,
      passTov: box.passTov + segment.away.passTov,
      liveTov: box.liveTov + segment.away.liveTov,
      offFoulsDrawn: box.offFoulsDrawn + segment.away.offFoulsDrawn,
      ownMissReb: box.ownMissReb + segment.away.ownMissReb,
      teamMissReb: box.teamMissReb + segment.away.teamMissReb,
    }), { pts: 0, fgm: 0, fga: 0, fg3m: 0, fg3a: 0, ftm: 0, fta: 0, tov: 0, oreb: 0, dreb: 0, passTov: 0, liveTov: 0, offFoulsDrawn: 0, ownMissReb: 0, teamMissReb: 0 }),
    parsed.segments.reduce((sum, segment) => sum + segment.seconds, 0),
  );
  assert.ok(home.fga > 0 && home.fta > 0 && home.dreb > 0);
  assert.ok(rates);
  for (const key of ["oFtr", "dEfg", "dTov", "dOreb", "dFtr"] as const) {
    assert.equal(Number.isFinite(rates[key]), true, key);
  }
  assert.equal(Number.isFinite(dtovInfluence(rates.dTov, 12)), true);
});

test("luck adjustment pulls opponent threes and free throws toward the baselines", () => {
  const adjusted = luckAdjust({
    pts: 10, fgm: 2, fga: 6, fg3m: 2, fg3a: 4, ftm: 2, fta: 2, tov: 0, oreb: 0, dreb: 0,
    passTov: 0, liveTov: 0, offFoulsDrawn: 0, ownMissReb: 0, teamMissReb: 0,
  }, 100);
  assert.equal(Math.round(adjusted.fg3m * 1000) / 1000, 1.448);
  assert.equal(Math.round(adjusted.ftm * 1000) / 1000, 1.56);
  assert.ok(adjusted.pts < 10);
});

test("ridge RAPM ranks the player who lifts the margin", () => {
  const rows = ridgeRapm([
    { offense: ["star", "a", "b", "c", "d"], defense: ["w", "x", "y", "z", "q"], margin: 12, poss: 80 },
    { offense: ["e", "a", "b", "c", "d"], defense: ["w", "x", "y", "z", "q"], margin: -4, poss: 80 },
    { offense: ["star", "a", "b", "c", "e"], defense: ["w", "x", "y", "z", "r"], margin: 10, poss: 70 },
    { offense: ["f", "a", "b", "c", "d"], defense: ["w", "x", "y", "z", "q"], margin: -6, poss: 60 },
  ], 50);
  const star = rows.find((row) => row.id === "star");
  const bench = rows.find((row) => row.id === "e");
  assert.ok(star && bench);
  assert.ok(star.rapm > bench.rapm);
});
