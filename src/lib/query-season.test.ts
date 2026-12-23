import assert from "node:assert/strict";
import test from "node:test";
import { applyQuery, type QueryState } from "./query";
import type { MetricDef, PlayerRow } from "./types";

const metrics: MetricDef[] = [
  { key: "ts", label: "TS%", digits: 1, kind: "pct", higherBetter: true },
  { key: "pts36", label: "PTS/36", digits: 1, kind: "num", higherBetter: true },
];

function seasonRow(season: number, ts: number): PlayerRow {
  return {
    id: "nba-sas-stephon-castle",
    name: "Stephon Castle",
    team: "SAS",
    teamName: "San Antonio Spurs",
    pos: "G",
    season,
    split: "rs",
    values: { gp: 70, min: 30, ts, pts36: 16 },
    percentiles: {},
    appeared: true,
  };
}

const state: QueryState = {
  team: "ALL",
  pos: "ALL",
  minGames: "40",
  minFloor: "24",
  sort: "ts",
  dir: "desc",
  limit: "",
  rules: [{ id: "ts", metric: "ts", op: "gte", value: "58" }],
  season: "2025",
  seasonFrom: "2024",
  split: "rs",
};

test("Query Lab keeps only the player-season rows that match", () => {
  const rows = applyQuery(
    [seasonRow(2025, 0.61), seasonRow(2024, 0.52)],
    metrics,
    state,
    "min",
    "gp",
  );
  assert.deepEqual(rows.map((row) => row.season), [2025]);
  assert.equal(rows[0]?.name, "Stephon Castle");
  assert.equal(rows.some((row) => row.season === 2024), false);
});

test("Query Lab keeps every matching season and labels each row", () => {
  const rows = applyQuery(
    [seasonRow(2025, 0.61), seasonRow(2024, 0.59)],
    metrics,
    state,
    "min",
    "gp",
  );
  assert.deepEqual(rows.map((row) => row.season).sort(), [2024, 2025]);
});
