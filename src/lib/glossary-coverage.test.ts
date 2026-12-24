import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import { NBA_GLOSSARY, NBA_GLOSSARY_CATEGORIES, ORIGINAL_GLOSSARY_TERM_NAMES } from "./glossary";
import { glossaryPage } from "./glossaryPage";
import { LINEUP_METRIC_IDS, METRIC_GLOSSARY, REQUIRED_DESK_METRIC_IDS, TEAM_METRIC_IDS, metricEntry } from "./metricGlossary";
import { NBA_QUERY_METRICS, NBA_RATE_METRICS } from "./metrics";

const root = process.env.PP_ROOT ?? "/agent/repos/tmp-353065c95b4a4e38";

const FORBIDDEN = [
  "databallr",
  "DBCJason",
  "dlee4three",
  "SheedinATL",
  "NileHoops",
  "these articles",
  "the piece's ranking",
  "my opinion",
  "Champagnie's extension",
  "moved up from #35",
  "how the Spurs defend",
];

const UI_FILES = [
  "src/components/NbaScoutCard.tsx",
  "src/components/QueryLab.tsx",
  "src/components/HomeSearch.tsx",
  "src/components/CompareView.tsx",
  "src/components/StatsBoard.tsx",
  "src/components/LineupLab.tsx",
  "src/components/TodayHub.tsx",
  "src/app/teams/page.tsx",
  "src/app/teams/[abbr]/TeamDesk.tsx",
  "src/app/teams/compare/page.tsx",
  "src/app/scores/page.tsx",
  "src/app/chart-lab/page.tsx",
  "src/components/GlossaryView.tsx",
];

function source(path: string): string {
  return readFileSync(join(root, path), "utf8");
}

test("every original glossary section and term is on the NBA glossary page", () => {
  assert.equal(NBA_GLOSSARY_CATEGORIES.filter((category) => category.id !== "desk-metrics").length, 9);
  const page = glossaryPage("nba");
  const names = new Set(page.terms.map((term) => term.term));
  for (const name of ORIGINAL_GLOSSARY_TERM_NAMES) {
    assert.ok(names.has(name), `missing glossary term: ${name}`);
    assert.ok(NBA_GLOSSARY.some((term) => term.term === name), `missing source term: ${name}`);
  }
  for (const category of NBA_GLOSSARY_CATEGORIES.filter((item) => item.id !== "desk-metrics")) {
    assert.ok(page.terms.some((term) => term.category === category.id), `empty section: ${category.label}`);
  }
});

test("glossary wording stays original and user-facing copy never says WOWY", () => {
  const blobs = [
    source("src/lib/glossary.ts"),
    source("src/lib/metricGlossary.ts"),
    source("src/lib/glossaryPage.ts"),
    ...UI_FILES.map(source),
    source("src/lib/nba-search.ts"),
    source("src/components/TodayHub.tsx"),
  ].join("\n");
  for (const phrase of FORBIDDEN) {
    assert.equal(blobs.toLowerCase().includes(phrase.toLowerCase()), false, phrase);
  }
  const ui = UI_FILES.map(source).join("\n") + source("src/lib/nba-search.ts") + source("src/lib/metricGlossary.ts") + source("src/lib/glossary.ts");
  assert.equal(/\bWOWY\b/.test(ui), false);
  assert.equal(ui.includes("With or Without You"), false);
  assert.match(source("src/lib/nba-search.ts"), /wowy/);
});

test("every displayed NBA metric has a glossary definition, formula when computed, and tooltip source", () => {
  const displayed = new Set<string>([
    ...NBA_RATE_METRICS.map((metric) => metric.key),
    ...NBA_QUERY_METRICS.map((metric) => metric.key),
    "gp",
    "min",
    "ballSecurity",
    "rimPressure",
    ...Object.values(TEAM_METRIC_IDS),
    ...Object.values(LINEUP_METRIC_IDS),
    "lineupTime",
    "lineupSupport",
    "lineupSample",
    "lineupLeverage",
    "lineupLuck",
    "lineupOts",
    "lineupOtovGap",
    "lineupOrebGap",
    "lineupDts",
    "lineupDtovGap",
    "lineupDrebGap",
    "lineupRapm",
    "on-off",
    "onOff",
    ...REQUIRED_DESK_METRIC_IDS,
  ]);

  const page = glossaryPage("nba");
  const pageMetricIds = new Set(page.terms.map((term) => term.metricId).filter(Boolean));

  for (const id of displayed) {
    const entry = metricEntry(id);
    assert.ok(entry, `missing tooltip glossary entry: ${id}`);
    assert.ok(entry.explanation.trim().length > 20, `thin explanation: ${id}`);
    assert.ok(pageMetricIds.has(id), `glossary page missing metric: ${id}`);
    const pageTerm = page.terms.find((term) => term.metricId === id);
    assert.equal(pageTerm?.definition, entry.explanation, `glossary drifted from tooltip: ${id}`);
    assert.equal(pageTerm?.formula, entry.formula, `formula drifted from tooltip: ${id}`);
  }

  const turnover = metricEntry("tovEcon");
  assert.equal(turnover?.formula, "Turnover Economy = 1 − TOV / (FGA + 0.44 × FTA + TOV)");
  assert.match(source("src/lib/metrics.ts"), /tovEcon: 1 - rate\(p\.tov, plays\)/);

  const sample = metricEntry("lineupSample");
  assert.match(sample?.explanation ?? "", /minutes/);
  assert.ok(sample?.formula);

  for (const file of UI_FILES.filter((path) => path !== "src/components/GlossaryView.tsx")) {
    assert.match(source(file), /MetricTooltip|MetricSortLabel/, `${file} has no metric tooltip`);
  }
  assert.match(source("src/components/GlossaryView.tsx"), /glossaryPage/);
  assert.match(source("src/components/MetricTooltip.tsx"), /metricEntry/);
  assert.equal(METRIC_GLOSSARY.length >= displayed.size, true);
});

test("displayed NBA metrics are not filled from a simulated tracking dataset", () => {
  const blobs = [
    source("src/lib/metrics.ts"),
    source("src/components/NbaScoutCard.tsx"),
    source("src/components/QueryLab.tsx"),
    source("src/lib/nba-search.ts"),
    source("src/lib/metricGlossary.ts"),
    source("src/lib/glossary.ts"),
  ].join("\n");
  assert.equal(blobs.includes("nba-tracking"), false);
  assert.equal(blobs.includes("sampleTracking"), false);
  for (const key of ["stovPct", "rimAst36", "stopPct", "oSwing", "foulPct", "rFtov"]) {
    assert.equal(blobs.includes(key), false, key);
  }
  assert.equal(source("src/components/LineupLab.tsx").includes("Shot Profile"), false);
  assert.equal(source("src/components/LineupLab.tsx").includes("Opponent 3PT luck"), false);
  assert.match(source("src/components/LineupLab.tsx"), /Shooting-luck adjustment/);
  assert.match(source("src/components/LineupLab.tsx"), /OFF FTR/);
  assert.match(source("src/components/LineupLab.tsx"), /DEF eFG%/);
  assert.match(source("src/app/teams/page.tsx"), /dTOV/);
  assert.match(source("src/app/teams/[abbr]/TeamDesk.tsx"), /teamDtov/);
  assert.match(source("src/lib/nba-live.ts"), /"opponent"/);
  assert.match(source("src/lib/nba-power.ts"), /"dtov"/);
  assert.match(source("src/components/LineupLab.tsx"), /const \[builderOpen, setBuilderOpen\] = useState\(true\)/);
  assert.match(source("src/components/LineupLab.tsx"), /const \[seasonsOpen, setSeasonsOpen\] = useState\(false\)/);
  assert.match(source("src/components/LineupLab.tsx"), /const \[drawer, setDrawer\] = useState\(false\)/);
  assert.match(source("src/lib/nba-live.ts"), /activeIndex\(\)/);
});

test("Top Lineups Sample column renders shared minutes as a number", () => {
  const lineup = source("src/components/LineupLab.tsx");
  assert.match(lineup, /lineupSample/);
  assert.match(lineup, /row\.rates\.min\.toFixed\(1\)/);
  assert.equal(lineup.includes("Small sample"), false);
  assert.equal(lineup.includes('? "Small sample" : "Sample"'), false);
});
