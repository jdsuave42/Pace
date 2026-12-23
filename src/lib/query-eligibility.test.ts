import assert from "node:assert/strict";
import test from "node:test";
import { eligibleIds, keepEligibleRows } from "./query-eligibility";
import { isAllowedScoreDate, isCalendarDate, parseTeamId } from "./request-guards";

test("Query Lab keeps active roster players and players with minutes this season", () => {
  const ids = eligibleIds([
    { id: "roster", activeTeam: "SAS", currentMinutes: 0 },
    { id: "minutes", activeTeam: "DEN", currentMinutes: 18.4 },
    { id: "gone", activeTeam: null, currentMinutes: 0 },
    { id: "intl", activeTeam: "INT", currentMinutes: 22 },
  ]);
  assert.deepEqual([...ids].sort(), ["minutes", "roster"]);
  const rows = keepEligibleRows(
    [
      { id: "roster", season: 2012 },
      { id: "roster", season: 2025 },
      { id: "gone", season: 2012 },
    ],
    ids,
  );
  assert.deepEqual(rows.map((row) => `${row.id}:${row.season}`), ["roster:2012", "roster:2025"]);
});

test("score dates must be real calendar days and roster ids must be club ids", () => {
  assert.equal(isCalendarDate("2026-02-28"), true);
  assert.equal(isCalendarDate("2026-02-31"), false);
  assert.equal(isCalendarDate("2026-13-01"), false);
  assert.equal(isCalendarDate("2026-2-01"), false);
  assert.equal(parseTeamId("14"), 14);
  assert.equal(parseTeamId("30"), 30);
  assert.equal(parseTeamId("31"), null);
  assert.equal(parseTeamId("0"), null);
  assert.equal(parseTeamId("1.5"), null);
  assert.equal(parseTeamId("9999"), null);
  const now = new Date("2026-12-23T12:00:00Z");
  assert.equal(isAllowedScoreDate("2026-12-23", now), true);
  assert.equal(isAllowedScoreDate("2025-01-01", now), false);
  assert.equal(isAllowedScoreDate("2027-02-01", now), false);
});
