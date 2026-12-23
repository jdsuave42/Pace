import sample from "@/data/nba-sample.json";
import { applyDtovInfluence, dtovInfluence, leagueTurnoverAverage, turnoverRatePct } from "./dtov";
import { nbaLatestSeason } from "./season";

export { applyDtovInfluence, dtovInfluence, leagueTurnoverAverage, turnoverRatePct };

export type TeamPower = {
  abbr: string;
  name: string;
  conference: string;
  wins: number;
  losses: number;
  record: string;
  net: number;
  off: number;
  def: number;
  pace: number;
  efg: number;
  tov: number;
  oreb: number;
  ftr: number;
  rim: number;
  glass: number;
  dtov: number;
  defEfg: number;
  defTov: number;
  defFtr: number;
  ranks: Record<string, number>;
};

const KEYS = ["net", "off", "def", "pace", "efg", "tov", "oreb", "ftr", "rim", "glass", "dtov", "defEfg", "defTov", "defFtr"] as const;
const LOWER_BETTER = new Set(["def", "tov", "rim", "defEfg", "defFtr"]);

export function rankTeamPower(rows: TeamPower[]): TeamPower[] {
  const ranked = rows.map((row) => ({ ...row, ranks: { ...row.ranks } }));
  for (const key of KEYS) {
    const ordered = [...ranked].sort((a, b) => {
      const left = Number.isFinite(a[key]) ? a[key] : LOWER_BETTER.has(key) ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
      const right = Number.isFinite(b[key]) ? b[key] : LOWER_BETTER.has(key) ? Number.POSITIVE_INFINITY : Number.NEGATIVE_INFINITY;
      const delta = left - right;
      const byKey = LOWER_BETTER.has(key) ? delta : -delta;
      return byKey || a.name.localeCompare(b.name);
    });
    ordered.forEach((row, index) => {
      row.ranks[key] = Number.isFinite(row[key]) ? index + 1 : 0;
    });
  }
  return ranked.sort((a, b) => {
    const left = Number.isFinite(a.net) ? a.net : Number.NEGATIVE_INFINITY;
    const right = Number.isFinite(b.net) ? b.net : Number.NEGATIVE_INFINITY;
    return right - left || a.name.localeCompare(b.name);
  });
}

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i += 1) value = (value * 33 + text.charCodeAt(i)) >>> 0;
  return value;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function teamPowerRatings(season = nbaLatestSeason()): TeamPower[] {
  const rows = sample.teams.map((team) => {
    const seed = hash(`${team.abbr}:${season}`);
    const swing = (seed % 17) - 8;
    const drift = (season - 2026) * 0.35;
    const off = round1(114.2 + swing * 0.55 + ((seed >> 2) % 8) / 10 + drift);
    const def = round1(114.2 - swing * 0.55 + ((seed >> 5) % 8) / 10 - drift / 2);
    const net = round1(off - def);
    const wins = Math.max(14, Math.min(46, Math.round(25 + net * 1.5)));
    const losses = 50 - wins;
    return {
      abbr: team.abbr,
      name: team.fullName,
      conference: team.conference,
      wins,
      losses,
      record: `${wins}-${losses}`,
      net,
      off,
      def,
      pace: round1(96 + ((seed >> 5) % 70) / 10),
      efg: round1(51 + ((seed >> 2) % 50) / 10),
      tov: round1(11 + ((seed >> 4) % 30) / 10),
      oreb: round1(24 + ((seed >> 6) % 50) / 10),
      ftr: round1(22 + ((seed >> 1) % 40) / 10),
      rim: round1(58 + ((seed >> 7) % 40) / 10),
      glass: round1(70 + ((seed >> 8) % 40) / 10),
      dtov: Number.NaN,
      defEfg: Number.NaN,
      defTov: Number.NaN,
      defFtr: Number.NaN,
      ranks: {} as Record<string, number>,
    };
  });
  return rankTeamPower(rows);
}

export function leagueAverage(rows: TeamPower[]): TeamPower {
  const avg = (key: (typeof KEYS)[number]) => {
    const vals = rows.map((row) => row[key]).filter((value) => Number.isFinite(value));
    return vals.length ? round1(vals.reduce((sum, value) => sum + value, 0) / vals.length) : Number.NaN;
  };
  return {
    abbr: "AVG",
    name: "League Average",
    conference: "",
    wins: 0,
    losses: 0,
    record: "—",
    net: avg("net"),
    off: avg("off"),
    def: avg("def"),
    pace: avg("pace"),
    efg: avg("efg"),
    tov: avg("tov"),
    oreb: avg("oreb"),
    ftr: avg("ftr"),
    rim: avg("rim"),
    glass: avg("glass"),
    dtov: avg("dtov"),
    defEfg: avg("defEfg"),
    defTov: avg("defTov"),
    defFtr: avg("defFtr"),
    ranks: {},
  };
}

export function teamPower(abbr: string, season = nbaLatestSeason()): TeamPower | undefined {
  return teamPowerRatings(season).find((row) => row.abbr === abbr.toUpperCase());
}
