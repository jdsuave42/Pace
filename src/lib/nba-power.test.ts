import assert from "node:assert/strict";
import test from "node:test";
import { applyDtovInfluence, dtovInfluence, leagueTurnoverAverage, turnoverRatePct } from "./dtov";

test("opponent turnover rate uses the used-play formula", () => {
  const rate = turnoverRatePct(10, 80, 20);
  assert.ok(rate != null);
  assert.equal(Math.round(rate * 10) / 10, 10.1);
  assert.equal(Math.round((turnoverRatePct(undefined, 80, 20, 0.132) ?? 0) * 10) / 10, 13.2);
});

test("dTOV influence is opponent TOV% minus league-average TOV%", () => {
  assert.equal(dtovInfluence(14.2, 12.4), 1.8);
  assert.equal(dtovInfluence(11.2, 12.4), -1.2);
  assert.equal(Number.isNaN(dtovInfluence(undefined, 12.4)), true);
});

test("live dTOV is opponent turnover rate minus the board league average", () => {
  const rows = applyDtovInfluence(
    [
      { abbr: "DEN", tov: 12.0, dtov: Number.NaN },
      { abbr: "OKC", tov: 13.0, dtov: Number.NaN },
      { abbr: "BOS", tov: 12.5, dtov: Number.NaN },
    ],
    new Map([["DEN", 14.2], ["OKC", 11.2], ["BOS", 12.5]]),
  );
  assert.equal(leagueTurnoverAverage(rows), 12.5);
  assert.equal(rows.find((row) => row.abbr === "DEN")?.dtov, 1.7);
  assert.equal(rows.find((row) => row.abbr === "OKC")?.dtov, -1.3);
  assert.equal(rows.find((row) => row.abbr === "BOS")?.dtov, 0);
});
