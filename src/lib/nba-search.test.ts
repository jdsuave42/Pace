import assert from "node:assert/strict";
import test from "node:test";
import { answerNbaSearch, parseNbaQuery, type SearchContext } from "./nba-search";
import type { MetricDef, PlayerRow } from "./types";

const metrics: MetricDef[] = [
  { key: "ftr", label: "FTR", digits: 1, kind: "pct", higherBetter: true },
  { key: "tpar", label: "3PR", digits: 1, kind: "pct", higherBetter: true },
  { key: "tovEcon", label: "Turnover Economy", digits: 1, kind: "pct", higherBetter: true },
  { key: "tovPct", label: "TOV%", digits: 1, kind: "pct", higherBetter: false },
  { key: "ts", label: "TS%", digits: 1, kind: "pct", higherBetter: true },
  { key: "fg3Pct", label: "3P%", digits: 1, kind: "pct", higherBetter: true },
  { key: "pts36", label: "PTS/36", digits: 1, kind: "num", higherBetter: true },
  { key: "fg3a36", label: "3PA/36", digits: 1, kind: "num", higherBetter: true },
  { key: "fga36", label: "FGA/36", digits: 1, kind: "num", higherBetter: true },
  { key: "fta36", label: "FTA/36", digits: 1, kind: "num", higherBetter: true },
];

function player(id: string, name: string, team: string, pos: string, values: Record<string, number>): PlayerRow {
  return {
    id,
    name,
    team,
    teamName: team,
    pos,
    values: { gp: 60, min: 32, pts36: 20, ts: 0.58, fg3Pct: 0.36, ...values },
    percentiles: {},
    appeared: true,
  };
}

const context: SearchContext = {
  metrics,
  teams: [
    { abbr: "DEN", name: "Denver Nuggets", net: 4.1, off: 116, def: 111.9, ranks: { net: 3 } },
    { abbr: "OKC", name: "Oklahoma City Thunder", net: 8.2, off: 118, def: 109.8, ranks: { net: 1 } },
    { abbr: "SAS", name: "San Antonio Spurs", net: 6.4, off: 117, def: 110.6, ranks: { net: 2 } },
  ],
  players: [
    player("jokic", "Nikola Jokic", "DEN", "C", { ftr: 0.34, tpar: 0.28, tovEcon: 0.9, tovPct: 0.1 }),
    player("wemby", "Victor Wembanyama", "SAS", "C", { ftr: 0.31, tpar: 0.42, tovEcon: 0.86, tovPct: 0.14 }),
    player("chet", "Chet Holmgren", "OKC", "C", { ftr: 0.22, tpar: 0.4, tovEcon: 0.88, tovPct: 0.12 }),
    player("guard", "Sample Guard", "DEN", "G", { ftr: 0.18, tpar: 0.5, tovEcon: 0.84, tovPct: 0.16, fg3Pct: 0.41 }),
  ],
};

const EXAMPLE = "please show me centers with over a .20 ftr less then a .47 3pr that also have below average turnover economy";

test("parses the centers free-throw, three-point rate, and turnover economy example", () => {
  const parsed = parseNbaQuery(EXAMPLE, context);
  assert.equal(parsed.state.pos, "C");
  const ftr = parsed.state.rules.find((rule) => rule.metric === "ftr");
  const tpar = parsed.state.rules.find((rule) => rule.metric === "tpar");
  const econ = parsed.state.rules.find((rule) => rule.metric === "tovEcon");
  assert.equal(ftr?.op, "gt");
  assert.equal(ftr?.value, "20.0");
  assert.equal(tpar?.op, "lt");
  assert.equal(tpar?.value, "47.0");
  assert.equal(econ?.op, "lt");
  const average = context.players.reduce((sum, row) => sum + (row.values.tovEcon ?? 0), 0) / context.players.length;
  assert.equal(econ?.value, (average * 100).toFixed(1));
});

test("accepts typo and wording variants for the same filters", () => {
  const variants = [
    "centers with over .20 ftr under .47 3par and below average tov economy",
    "C with more than 20% ft rate less than 47 3pt rate and below average turnover economy",
    "centers over a .20 ftr < .47 3pr below average turnover economy",
  ];
  for (const query of variants) {
    const parsed = parseNbaQuery(query, context);
    assert.equal(parsed.state.pos, "C", query);
    assert.equal(parsed.state.rules.find((rule) => rule.metric === "ftr")?.op, "gt", query);
    assert.equal(parsed.state.rules.find((rule) => rule.metric === "tpar")?.op, "lt", query);
    assert.equal(parsed.state.rules.find((rule) => rule.metric === "tovEcon")?.op, "lt", query);
  }
});

test("turns above and below average into dataset bounds", () => {
  const below = parseNbaQuery("forwards with below average true shooting", context);
  const above = parseNbaQuery("guards with above average turnover economy", context);
  const tsAverage = context.players.reduce((sum, row) => sum + (row.values.ts ?? 0), 0) / context.players.length;
  const econAverage = context.players.reduce((sum, row) => sum + (row.values.tovEcon ?? 0), 0) / context.players.length;
  assert.equal(below.state.rules[0]?.metric, "ts");
  assert.equal(below.state.rules[0]?.op, "lt");
  assert.equal(below.state.rules[0]?.value, (tsAverage * 100).toFixed(1));
  assert.equal(above.state.pos, "G");
  assert.equal(above.state.rules[0]?.metric, "tovEcon");
  assert.equal(above.state.rules[0]?.op, "gt");
  assert.equal(above.state.rules[0]?.value, (econAverage * 100).toFixed(1));
});

test("reads thresholds written after the metric and relative bounds", () => {
  const after = parseNbaQuery("centers with ftr over .20 and 3pr under .47 and turnover economy below average", context);
  assert.equal(after.state.pos, "C");
  assert.equal(after.state.rules.find((rule) => rule.metric === "ftr")?.op, "gt");
  assert.equal(after.state.rules.find((rule) => rule.metric === "ftr")?.value, "20.0");
  assert.equal(after.state.rules.find((rule) => rule.metric === "tpar")?.op, "lt");
  assert.equal(after.state.rules.find((rule) => rule.metric === "tpar")?.value, "47.0");
  assert.equal(after.state.rules.find((rule) => rule.metric === "tovEcon")?.op, "lt");
  const elite = parseNbaQuery("centers with elite free throw rate", context);
  assert.equal(elite.state.rules[0]?.metric, "ftr");
  assert.equal(elite.state.rules[0]?.op, "gte");
  const bottom = parseNbaQuery("guards with bottom 25% turnover economy", context);
  assert.equal(bottom.state.pos, "G");
  assert.equal(bottom.state.rules[0]?.metric, "tovEcon");
  assert.equal(bottom.state.rules[0]?.op, "lte");
});

test("high and good metric wording becomes above-average rules", () => {
  const parsed = parseNbaQuery("centers with high free throw rate, high three point rate, and good turnover economy", context);
  assert.equal(parsed.state.pos, "C");
  assert.equal(parsed.state.rules.find((rule) => rule.metric === "ftr")?.op, "gt");
  assert.equal(parsed.state.rules.find((rule) => rule.metric === "tpar")?.op, "gt");
  assert.equal(parsed.state.rules.find((rule) => rule.metric === "tovEcon")?.op, "gt");
  assert.ok(parsed.state.rules.every((rule) => rule.value !== ""));
});

test("attempt-volume phrases map to per-36 query columns", () => {
  const threes = parseNbaQuery("guards with over 8 three point attempts", context);
  const shots = parseNbaQuery("centers with fga/36 over 14", context);
  const line = parseNbaQuery("forwards with at least 5 free throw attempts", context);
  assert.equal(threes.state.rules[0]?.metric, "fg3a36");
  assert.equal(shots.state.rules[0]?.metric, "fga36");
  assert.equal(line.state.rules[0]?.metric, "fta36");
  const answer = answerNbaSearch("centers with 3pa over 6", context);
  assert.equal(answer.kind, "query");
  if (answer.kind === "query") {
    assert.ok(answer.metrics.some((metric) => metric.key === "fg3a36"));
  }
});

test("rejects off-topic home questions and keeps NBA lookups", () => {
  const weather = answerNbaSearch("what is the weather in denver tomorrow", context);
  const recipe = answerNbaSearch("best chocolate chip cookie recipe", context);
  const chat = answerNbaSearch("write a python script to sort a list", context);
  assert.equal(weather.kind, "reject");
  assert.equal(recipe.kind, "reject");
  assert.equal(chat.kind, "reject");
  if (weather.kind === "reject") {
    assert.match(weather.message, /only answers questions using the site's NBA data/);
    assert.ok(weather.examples.length > 0);
  }
  const jokic = answerNbaSearch("Jokic", context);
  assert.equal(jokic.kind, "players");
  const compare = answerNbaSearch("compare Wemby and Chet", context);
  assert.equal(compare.kind, "compare");
});
