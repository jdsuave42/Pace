import type { MetricDef, NbaRaw, PlayerRow } from "./types";

export const NBA_METRICS: MetricDef[] = [
  { key: "pts", label: "PTS", digits: 1, kind: "num", higherBetter: true },
  { key: "reb", label: "REB", digits: 1, kind: "num", higherBetter: true },
  { key: "ast", label: "AST", digits: 1, kind: "num", higherBetter: true },
  { key: "ts", label: "TS%", digits: 1, kind: "pct", higherBetter: true },
  { key: "rts", label: "rTS%", digits: 1, kind: "pct", higherBetter: true },
  { key: "efg", label: "eFG%", digits: 1, kind: "pct", higherBetter: true },
  { key: "astTo", label: "AST/TO", digits: 2, kind: "num", higherBetter: true },
  { key: "pts36", label: "PTS/36", digits: 1, kind: "num", higherBetter: true },
  { key: "reb36", label: "REB/36", digits: 1, kind: "num", higherBetter: true },
  { key: "ast36", label: "AST/36", digits: 1, kind: "num", higherBetter: true },
  { key: "tpar", label: "3PAr", digits: 1, kind: "pct", higherBetter: true },
  { key: "ftr", label: "FTr", digits: 1, kind: "pct", higherBetter: true },
  { key: "pp", label: "P&P Index", digits: 1, kind: "num", higherBetter: true },
];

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
  { key: "pp", label: "P&P Index", digits: 1, kind: "num", higherBetter: true },
];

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
  { key: "pp", label: "P&P Index", digits: 1, kind: "num", higherBetter: true },
];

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

function percentileRank(values: number[], value: number, higherBetter: boolean): number {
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

function applyPercentiles(rows: PlayerRow[], metrics: MetricDef[]): void {
  for (const metric of metrics) {
    const vals = rows.map((r) => r.values[metric.key] ?? 0);
    for (const row of rows) {
      row.percentiles[metric.key] = percentileRank(vals, row.values[metric.key] ?? 0, metric.higherBetter);
    }
  }
}

function indexFrom(percentiles: Record<string, number>, keys: string[]): number {
  const sum = keys.reduce((acc, key) => acc + (percentiles[key] ?? 0), 0);
  return Math.round((sum / keys.length) * 10) / 10;
}

export function buildNbaRows(raw: NbaRaw[]): { players: PlayerRow[]; league: Record<string, number> } {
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
    const ts = div(p.pts, 2 * (p.fga + 0.44 * p.fta));
    const efg = div(p.fgm + 0.5 * p.fg3m, p.fga);
    const min = p.min || 1;
    const values: Record<string, number> = {
      gp: p.gp,
      min: p.min,
      pts: p.pts,
      reb: p.reb,
      ast: p.ast,
      stl: p.stl,
      blk: p.blk,
      tov: p.tov,
      ts,
      rts: ts - leagueTs,
      efg,
      astTo: div(p.ast, p.tov),
      pts36: (p.pts / min) * 36,
      reb36: (p.reb / min) * 36,
      ast36: (p.ast / min) * 36,
      stocks36: ((p.stl + p.blk) / min) * 36,
      tpar: div(p.fg3a, p.fga),
      ftr: div(p.fta, p.fga),
      pp: 0,
    };
    return {
      id: p.id,
      name: p.name,
      team: p.team,
      teamName: p.teamName,
      pos: p.pos,
      values,
      percentiles: {},
    };
  });

  applyPercentiles(players, [
    ...NBA_METRICS.filter((m) => m.key !== "pp"),
    { key: "stocks36", label: "Stocks/36", digits: 1, kind: "num", higherBetter: true },
  ]);
  for (const row of players) {
    row.values.pp = indexFrom(row.percentiles, ["ts", "pts36", "ast36", "reb36", "stocks36", "astTo"]);
  }
  applyPercentiles(players, NBA_METRICS);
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
      pp: 0,
    };
    return { id: p.id, name: p.name, team: p.team, teamName: p.teamName, pos: p.pos, values, percentiles: {} };
  });

  applyPercentiles(players, HITTER_METRICS.filter((m) => m.key !== "pp"));
  for (const row of players) {
    row.values.pp = indexFrom(row.percentiles, ["obp", "slg", "iso", "bbPct", "kPct", "woba"]);
  }
  applyPercentiles(players, HITTER_METRICS);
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
      pp: 0,
    };
    return { id: p.id, name: p.name, team: p.team, teamName: p.teamName, pos: "P", values, percentiles: {} };
  });

  applyPercentiles(players, PITCHER_METRICS.filter((m) => m.key !== "pp"));
  for (const row of players) {
    row.values.pp = indexFrom(row.percentiles, ["era", "whip", "fip", "k9", "bb9", "hr9"]);
  }
  applyPercentiles(players, PITCHER_METRICS);
  return { players, league: { era: lgEra, fipConst } };
}
