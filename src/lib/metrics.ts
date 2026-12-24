import type { MetricDef, NbaRaw, PlayerRow } from "./types";

export const NBA_METRICS: MetricDef[] = [
  { key: "pts", label: "PTS", digits: 1, kind: "num", higherBetter: true, glossaryId: "points" },
  { key: "reb", label: "REB", digits: 1, kind: "num", higherBetter: true, glossaryId: "rebounds" },
  { key: "ast", label: "AST", digits: 1, kind: "num", higherBetter: true, glossaryId: "assists" },
  { key: "ts", label: "TS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "ts" },
  { key: "rts", label: "rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "rts", signed: true },
  { key: "efg", label: "eFG%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "efg" },
  { key: "astTo", label: "AST/TO", digits: 2, kind: "num", higherBetter: true, glossaryId: "ast-to" },
  { key: "pts36", label: "PTS/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
  { key: "reb36", label: "REB/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
  { key: "ast36", label: "AST/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
  { key: "tpar", label: "3PR", digits: 1, kind: "pct", higherBetter: true, glossaryId: "three-point-rate" },
  { key: "ftr", label: "FTR", digits: 1, kind: "pct", higherBetter: true, glossaryId: "free-throw-rate" },
];

export const NBA_RATE_METRICS: MetricDef[] = [
  { key: "ts", label: "TS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "ts" },
  { key: "rts", label: "rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "rts", signed: true },
  { key: "efg", label: "eFG%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "efg" },
  { key: "fgPct", label: "FG%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "field-goal-pct" },
  { key: "fg3Pct", label: "3P%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "three-point-pct" },
  { key: "ftPct", label: "FT%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "free-throw-pct" },
  { key: "tpar", label: "3PR", digits: 1, kind: "pct", higherBetter: true, glossaryId: "three-point-rate" },
  { key: "ftr", label: "FTR", digits: 1, kind: "pct", higherBetter: true, glossaryId: "free-throw-rate" },
  { key: "tovPct", label: "TOV%", digits: 1, kind: "pct", higherBetter: false, glossaryId: "tov-pct" },
  { key: "tovEcon", label: "Turnover Economy", digits: 1, kind: "pct", higherBetter: true, glossaryId: "tov-pct" },
  { key: "astTo", label: "A/TO", digits: 2, kind: "num", higherBetter: true, glossaryId: "ast-to" },
  { key: "pts36", label: "PTS/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
  { key: "reb36", label: "REB/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
  { key: "ast36", label: "AST/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
  { key: "stl36", label: "STL/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "stocks" },
  { key: "blk36", label: "BLK/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "stocks" },
  { key: "stocks36", label: "STL+BLK/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "stocks" },
  { key: "fg3a36", label: "3PA/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "three-point-attempts" },
  { key: "fga36", label: "FGA/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "shot-volume" },
  { key: "fta36", label: "FTA/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "free-throw-attempts" },
  { key: "boxOff", label: "ORTG", digits: 1, kind: "num", higherBetter: true, glossaryId: "box-impact" },
  { key: "boxDef", label: "DRTG", digits: 1, kind: "num", higherBetter: false, glossaryId: "box-impact" },
  { key: "boxNet", label: "NET", digits: 1, kind: "num", higherBetter: true, glossaryId: "box-impact", signed: true },
  { key: "orebPct", label: "OREB%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "oreb-pct" },
  { key: "drbPct", label: "DREB%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "dreb-pct" },
  { key: "usgPct", label: "USG%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "usage-rate" },
  { key: "astPct", label: "AST%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "ast-pct" },
  { key: "potAst36", label: "POTAST/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "potential-assists" },
  { key: "pa1m", label: "PA/1M", digits: 2, kind: "num", higherBetter: true, glossaryId: "potential-assists" },
  { key: "onBall", label: "ON-BALL%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "on-ball-share" },
  { key: "creationFreq", label: "CREATION FREQ", digits: 1, kind: "pct", higherBetter: true, glossaryId: "creation-playtypes" },
  { key: "spacingFreq", label: "SPACING FREQ", digits: 1, kind: "pct", higherBetter: true, glossaryId: "spacer" },
  { key: "transitionFreq", label: "TRANSITION FREQ", digits: 1, kind: "pct", higherBetter: true, glossaryId: "transition" },
  { key: "finishingFreq", label: "FINISHING FREQ", digits: 1, kind: "pct", higherBetter: true, glossaryId: "play-finishing" },
  { key: "creationRts", label: "CREATION rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "creation-playtypes", signed: true },
  { key: "spacingRts", label: "SPACING rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "spacer", signed: true },
  { key: "transitionRts", label: "TRANSITION rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "transition", signed: true },
  { key: "finishingRts", label: "FINISHING rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "play-finishing", signed: true },
  { key: "dfga36", label: "DFGA/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "contesting" },
  { key: "dfgDiff", label: "DFG DIFF", digits: 1, kind: "pct", higherBetter: false, glossaryId: "dfg-diff", signed: true },
  { key: "rimDfga36", label: "RIM DFGA/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "contesting" },
  { key: "rimDiff", label: "RIM DIFF", digits: 1, kind: "pct", higherBetter: false, glossaryId: "rim-fg-diff", signed: true },
  { key: "lballs36", label: "LBALLS/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "loose-balls" },
  { key: "defl36", label: "DEFL/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "deflections" },
];

export const NBA_PROFILE_METRICS: MetricDef[] = NBA_RATE_METRICS;

export const NBA_HELD_METRICS = [
  { label: "USG%", glossaryId: "usage-rate", reason: "Shown only when BALLDONTLIE GOAT returns a usage percentage. The public formula otherwise needs club minutes and club shot totals." },
  { label: "AST%", glossaryId: "ast-pct", reason: "Shown only when BALLDONTLIE GOAT returns an assist percentage. The public formula otherwise needs club minutes and teammate field goals." },
  { label: "rAST%", glossaryId: "rast", reason: "Needs assist rate compared with a league baseline. This desk does not print a relative assist rate." },
  { label: "STL%", glossaryId: "stl-pct", reason: "Needs minutes share and opponent possessions." },
  { label: "BLK%", glossaryId: "blk-pct", reason: "Needs minutes share and opponent two-point attempts." },
  { label: "STK%", glossaryId: "stk-pct", reason: "Needs the on-floor steal and block rates above." },
  { label: "PTS/100", glossaryId: "per-100", reason: "Needs possessions played, not only a player box line." },
  { label: "AST/100", glossaryId: "per-100", reason: "Needs possessions played, not only a player box line." },
  { label: "REB/100", glossaryId: "per-100", reason: "Needs possessions played, not only a player box line." },
  { label: "3PA/100", glossaryId: "per-100", reason: "Needs possessions played, not only a player box line." },
] as const;

export const HITTER_METRICS: MetricDef[] = [
  { key: "avg", label: "AVG", digits: 3, kind: "avg", higherBetter: true },
  { key: "obp", label: "OBP", digits: 3, kind: "avg", higherBetter: true },
  { key: "slg", label: "SLG", digits: 3, kind: "avg", higherBetter: true },
  { key: "ops", label: "OPS", digits: 3, kind: "avg", higherBetter: true },
  { key: "iso", label: "ISO", digits: 3, kind: "avg", higherBetter: true },
  { key: "babip", label: "BABIP", digits: 3, kind: "avg", higherBetter: true },
  { key: "bbPct", label: "BB%", digits: 1, kind: "pct", higherBetter: true },
  { key: "kPct", label: "K%", digits: 1, kind: "pct", higherBetter: false },
  { key: "woba", label: "wOBA", digits: 3, kind: "avg", higherBetter: true },
  { key: "opsPlus", label: "OPS+", digits: 0, kind: "num", higherBetter: true },
  { key: "hr", label: "HR", digits: 0, kind: "num", higherBetter: true },
];

export const HITTER_RATE_METRICS: MetricDef[] = HITTER_METRICS.filter((metric) => metric.key !== "hr");

export const PITCHER_METRICS: MetricDef[] = [
  { key: "era", label: "ERA", digits: 2, kind: "num", higherBetter: false },
  { key: "whip", label: "WHIP", digits: 2, kind: "num", higherBetter: false },
  { key: "fip", label: "FIP", digits: 2, kind: "num", higherBetter: false },
  { key: "k9", label: "K/9", digits: 1, kind: "num", higherBetter: true },
  { key: "bb9", label: "BB/9", digits: 1, kind: "num", higherBetter: false },
  { key: "kbb", label: "K-BB%", digits: 1, kind: "pct", higherBetter: true },
  { key: "hr9", label: "HR/9", digits: 2, kind: "num", higherBetter: false },
  { key: "eraPlus", label: "ERA+", digits: 0, kind: "num", higherBetter: true },
  { key: "so", label: "SO", digits: 0, kind: "num", higherBetter: true },
  { key: "ip", label: "IP", digits: 1, kind: "num", higherBetter: true },
];

export const PITCHER_RATE_METRICS: MetricDef[] = PITCHER_METRICS.filter((metric) => metric.key !== "so" && metric.key !== "ip");

export const NBA_QUERY_METRICS: MetricDef[] = NBA_RATE_METRICS;

export const HITTER_QUERY_METRICS: MetricDef[] = HITTER_RATE_METRICS;

export const PITCHER_QUERY_METRICS: MetricDef[] = PITCHER_RATE_METRICS;

/** Public linear weights used by this site's wOBA formula. */
export const WOBA_WEIGHTS = {
  bb: 0.69,
  hbp: 0.722,
  single: 0.888,
  double: 1.271,
  triple: 1.616,
  hr: 2.101,
};

function div(n: number, d: number): number {
  return d === 0 ? 0 : n / d;
}

export function percentileRank(values: number[], value: number, higherBetter: boolean): number {
  if (values.length <= 1) return 50;
  const sorted = [...values].sort((a, b) => a - b);
  let below = 0;
  let equal = 0;
  for (const v of sorted) {
    if (v < value) below += 1;
    else if (v === value) equal += 1;
  }
  const pct = ((below + 0.5 * equal) / sorted.length) * 99;
  const ranked = higherBetter ? pct : 99 - pct;
  return Math.max(0, Math.min(99, Math.round(ranked)));
}

/** A missing rate stays missing. A player with no threes has no 3P%, not a 0% that ranks last. */
function rate(n: number, d: number): number {
  return d > 0 ? n / d : Number.NaN;
}

/** Fewer names than this is not a ranking. One player ranked alone would always read "50th". */
export const MIN_LEAGUE_POOL = 20;
const MIN_POSITION_POOL = 10;
/** Shooting percentages also need real attempts per game before they are ranked. */
const ATTEMPT_FLOOR: Record<string, string> = { fg3Pct: "fg3a", ftPct: "fta" };

/** Ten minutes a game and about a seventh of the most games anyone has played so far. */
export function nbaRankFloor(rows: Array<{ values: Record<string, number> }>): { gp: number; min: number } {
  const most = rows.reduce((top, row) => Math.max(top, row.values.gp ?? 0), 0);
  return { gp: Math.max(1, Math.floor(most * 0.15)), min: 10 };
}

function applyNbaPercentiles(rows: PlayerRow[]): void {
  const floor = nbaRankFloor(rows);
  const qualified = rows.filter((row) => (row.values.gp ?? 0) >= floor.gp && (row.values.min ?? 0) >= floor.min);
  const rank = (group: PlayerRow[], target: "percentiles" | "positionalPercentiles", smallest: number) => {
    for (const metric of NBA_RATE_METRICS) {
      const attempts = ATTEMPT_FLOOR[metric.key];
      const pool = group.filter((row) => Number.isFinite(row.values[metric.key]) && (!attempts || (row.values[attempts] ?? 0) >= 1));
      if (pool.length < smallest) continue;
      const values = pool.map((row) => row.values[metric.key]);
      for (const row of pool) (row[target] ??= {})[metric.key] = percentileRank(values, row.values[metric.key], metric.higherBetter);
    }
  };
  rank(qualified, "percentiles", MIN_LEAGUE_POOL);
  for (const pos of new Set(qualified.map((row) => row.pos))) {
    if (pos !== "—") rank(qualified.filter((row) => row.pos === pos), "positionalPercentiles", MIN_POSITION_POOL);
  }
}

export function recomputeNbaPercentiles(rows: PlayerRow[]): void {
  for (const row of rows) {
    row.percentiles = {};
    row.positionalPercentiles = {};
  }
  applyNbaPercentiles(rows);
}

function applyPercentiles(rows: PlayerRow[], metrics: MetricDef[]): void {
  for (const metric of metrics) {
    const vals = rows.map((r) => r.values[metric.key]).filter((value) => Number.isFinite(value));
    for (const row of rows) {
      const value = row.values[metric.key];
      if (!Number.isFinite(value) || !vals.length) continue;
      row.percentiles[metric.key] = percentileRank(vals, value, metric.higherBetter);
    }
  }
}

export function buildNbaRows(
  raw: NbaRaw[],
  salt = "",
  options: { live?: boolean; extras?: Record<string, Record<string, number>> } = {},
): { players: PlayerRow[]; league: Record<string, number> } {
  const totals = raw.reduce(
    (acc, p) => {
      acc.pts += p.pts * p.gp;
      acc.fga += p.fga * p.gp;
      acc.fta += p.fta * p.gp;
      acc.fgm += p.fgm * p.gp;
      acc.fg3m += p.fg3m * p.gp;
      return acc;
    },
    { pts: 0, fga: 0, fta: 0, fgm: 0, fg3m: 0 },
  );
  const leagueTs = div(totals.pts, 2 * (totals.fga + 0.44 * totals.fta));
  const leagueEfg = div(totals.fgm + 0.5 * totals.fg3m, totals.fga);

  const players: PlayerRow[] = raw.map((p) => {
    const ts = rate(p.pts, 2 * (p.fga + 0.44 * p.fta));
    const efg = rate(p.fgm + 0.5 * p.fg3m, p.fga);
    const min = p.min > 0 ? p.min : Number.NaN;
    const plays = p.fga + 0.44 * p.fta + p.tov;
    const values: Record<string, number> = {
      gp: p.gp,
      min: p.min,
      pts: p.pts,
      reb: p.reb,
      ast: p.ast,
      stl: p.stl,
      blk: p.blk,
      tov: p.tov,
      oreb: p.oreb,
      dreb: p.dreb,
      fgm: p.fgm,
      fga: p.fga,
      fg3m: p.fg3m,
      fg3a: p.fg3a,
      ftm: p.ftm,
      fta: p.fta,
      ts,
      rts: ts - leagueTs,
      efg,
      astTo: rate(p.ast, p.tov),
      pts36: (p.pts / min) * 36,
      reb36: (p.reb / min) * 36,
      ast36: (p.ast / min) * 36,
      stl36: (p.stl / min) * 36,
      blk36: (p.blk / min) * 36,
      stocks36: ((p.stl + p.blk) / min) * 36,
      tpar: rate(p.fg3a, p.fga),
      ftr: rate(p.fta, p.fga),
      tovPct: rate(p.tov, plays),
      tovEcon: 1 - rate(p.tov, plays),
      fgPct: rate(p.fgm, p.fga),
      fg3Pct: rate(p.fg3m, p.fg3a),
      ftPct: rate(p.ftm, p.fta),
      fg3a36: (p.fg3a / min) * 36,
      fga36: (p.fga / min) * 36,
      fta36: (p.fta / min) * 36,
    };
    const extra = options.extras?.[p.id];
    if (extra) {
      for (const [key, value] of Object.entries(extra)) {
        if (Number.isFinite(value)) values[key] = value;
      }
    }
    for (const key of Object.keys(values)) {
      if (!Number.isFinite(values[key])) delete values[key];
    }
    void salt;
    void options.live;
    return {
      id: p.id,
      name: p.name,
      team: p.team,
      teamName: p.teamName,
      pos: p.pos,
      values,
      percentiles: {},
      positionalPercentiles: {},
    };
  });

  applyNbaPercentiles(players);
  return { players, league: { ts: leagueTs, efg: leagueEfg } };
}

export type HitterRaw = {
  id: string;
  name: string;
  team: string;
  teamName: string;
  pos: string;
  g: number;
  pa: number;
  ab: number;
  h: number;
  d: number;
  t: number;
  hr: number;
  bb: number;
  so: number;
  ibb: number;
  hbp: number;
  sf: number;
  rbi: number;
  sb: number;
  r: number;
};

export type PitcherRaw = {
  id: string;
  name: string;
  team: string;
  teamName: string;
  pos: string;
  w: number;
  l: number;
  g: number;
  gs: number;
  sv: number;
  ipouts: number;
  h: number;
  er: number;
  hr: number;
  bb: number;
  so: number;
  hbp: number;
  bf: number;
};

export function buildHitterRows(raw: HitterRaw[]): { players: PlayerRow[]; league: Record<string, number> } {
  const tot = raw.reduce(
    (acc, p) => {
      acc.ab += p.ab;
      acc.h += p.h;
      acc.d += p.d;
      acc.t += p.t;
      acc.hr += p.hr;
      acc.bb += p.bb;
      acc.hbp += p.hbp;
      acc.sf += p.sf;
      return acc;
    },
    { ab: 0, h: 0, d: 0, t: 0, hr: 0, bb: 0, hbp: 0, sf: 0 },
  );
  const lgObp = div(tot.h + tot.bb + tot.hbp, tot.ab + tot.bb + tot.hbp + tot.sf);
  const lgSlg = div(tot.h - tot.d - tot.t - tot.hr + 2 * tot.d + 3 * tot.t + 4 * tot.hr, tot.ab);

  const players: PlayerRow[] = raw.map((p) => {
    const singles = p.h - p.d - p.t - p.hr;
    const avg = div(p.h, p.ab);
    const obp = div(p.h + p.bb + p.hbp, p.ab + p.bb + p.hbp + p.sf);
    const slg = div(singles + 2 * p.d + 3 * p.t + 4 * p.hr, p.ab);
    const ops = obp + slg;
    const babipDen = p.ab - p.so - p.hr + p.sf;
    const wobaDen = p.ab + p.bb - p.ibb + p.sf + p.hbp;
    const woba = div(
      WOBA_WEIGHTS.bb * (p.bb - p.ibb) +
        WOBA_WEIGHTS.hbp * p.hbp +
        WOBA_WEIGHTS.single * singles +
        WOBA_WEIGHTS.double * p.d +
        WOBA_WEIGHTS.triple * p.t +
        WOBA_WEIGHTS.hr * p.hr,
      wobaDen,
    );
    const values: Record<string, number> = {
      g: p.g,
      pa: p.pa,
      hr: p.hr,
      rbi: p.rbi,
      sb: p.sb,
      avg,
      obp,
      slg,
      ops,
      iso: slg - avg,
      babip: div(p.h - p.hr, babipDen),
      bbPct: div(p.bb, p.pa),
      kPct: div(p.so, p.pa),
      woba,
      opsPlus: 100 * (div(obp, lgObp) + div(slg, lgSlg) - 1),
    };
    return { id: p.id, name: p.name, team: p.team, teamName: p.teamName, pos: p.pos, values, percentiles: {} };
  });

  applyPercentiles(players, HITTER_QUERY_METRICS);
  return { players, league: { obp: lgObp, slg: lgSlg } };
}

export function buildPitcherRows(raw: PitcherRaw[]): { players: PlayerRow[]; league: Record<string, number> } {
  const tot = raw.reduce(
    (acc, p) => {
      acc.ip += p.ipouts / 3;
      acc.er += p.er;
      acc.hr += p.hr;
      acc.bb += p.bb;
      acc.hbp += p.hbp;
      acc.so += p.so;
      return acc;
    },
    { ip: 0, er: 0, hr: 0, bb: 0, hbp: 0, so: 0 },
  );
  const lgEra = div(9 * tot.er, tot.ip);
  const lgCore = div(13 * tot.hr + 3 * (tot.bb + tot.hbp) - 2 * tot.so, tot.ip);
  const fipConst = lgEra - lgCore;

  const players: PlayerRow[] = raw.map((p) => {
    const ip = p.ipouts / 3;
    const era = div(9 * p.er, ip);
    const values: Record<string, number> = {
      w: p.w,
      l: p.l,
      g: p.g,
      so: p.so,
      ip,
      era,
      whip: div(p.bb + p.h, ip),
      fip: div(13 * p.hr + 3 * (p.bb + p.hbp) - 2 * p.so, ip) + fipConst,
      k9: div(9 * p.so, ip),
      bb9: div(9 * p.bb, ip),
      kbb: div(p.so - p.bb, p.bf || p.so + p.bb),
      hr9: div(9 * p.hr, ip),
      eraPlus: era === 0 ? 0 : (lgEra / era) * 100,
    };
    return { id: p.id, name: p.name, team: p.team, teamName: p.teamName, pos: "P", values, percentiles: {} };
  });

  applyPercentiles(players, PITCHER_QUERY_METRICS);
  return { players, league: { era: lgEra, fipConst } };
}
