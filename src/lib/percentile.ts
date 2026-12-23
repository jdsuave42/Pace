export type PercentileTier = "low" | "mid" | "high";

type Band = {
  /** Inclusive poor edge. Higher-is-better metrics are poor at or below this value. */
  poor: number;
  /** Inclusive good edge. Higher-is-better metrics are good at or above this value. */
  good: number;
  lowerBetter?: boolean;
};

/**
 * Player-card values use the stored units: percentages and signed diffs are decimals,
 * and ratings, per-36 rates, and ratios are plain numbers.
 */
const PLAYER_BANDS: Record<string, Band> = {
  ts: { poor: 0.549, good: 0.6 },
  rts: { poor: -0.026, good: 0.02 },
  efg: { poor: 0.519, good: 0.57 },
  fgPct: { poor: 0.439, good: 0.5 },
  fg3Pct: { poor: 0.329, good: 0.37 },
  ftPct: { poor: 0.719, good: 0.83 },
  tpar: { poor: 0.299, good: 0.45 },
  ftr: { poor: 0.179, good: 0.3 },
  tovPct: { poor: 0.14, good: 0.105, lowerBetter: true },
  tovEcon: { poor: 0.86, good: 0.895 },
  ballSecurity: { poor: 0.86, good: 0.895 },
  astTo: { poor: 1.39, good: 2.2 },
  pts36: { poor: 13.9, good: 18.5 },
  fga36: { poor: 10.9, good: 14.5 },
  fg3a36: { poor: 3.4, good: 7 },
  fta36: { poor: 2.4, good: 5.5 },
  ast36: { poor: 2.5, good: 4.5 },
  potAst36: { poor: 4.9, good: 9 },
  pa1m: { poor: 0.13, good: 0.25 },
  astPct: { poor: 0.099, good: 0.2 },
  usgPct: { poor: 0.159, good: 0.22 },
  onBall: { poor: 0.079, good: 0.2 },
  reb36: { poor: 4.6, good: 7.5 },
  orebPct: { poor: 0.024, good: 0.065 },
  drbPct: { poor: 0.104, good: 0.175 },
  stl36: { poor: 0.9, good: 1.5 },
  blk36: { poor: 0.3, good: 0.9 },
  stocks36: { poor: 1.4, good: 2.4 },
  defl36: { poor: 1.9, good: 3.5 },
  lballs36: { poor: 0.6, good: 1.3 },
  dfga36: { poor: 8.9, good: 14 },
  rimDfga36: { poor: 2.4, good: 5.5 },
  dfgDiff: { poor: 0.021, good: -0.021, lowerBetter: true },
  rimDiff: { poor: 0.031, good: -0.031, lowerBetter: true },
  boxOff: { poor: 111.9, good: 118 },
  boxDef: { poor: 117, good: 112, lowerBetter: true },
  boxNet: { poor: -3.1, good: 3 },
  creationFreq: { poor: 0.149, good: 0.3 },
  spacingFreq: { poor: 0.149, good: 0.28 },
  transitionFreq: { poor: 0.079, good: 0.16 },
  finishingFreq: { poor: 0.099, good: 0.2 },
  creationRts: { poor: -0.031, good: 0.03 },
  spacingRts: { poor: -0.031, good: 0.03 },
  transitionRts: { poor: -0.031, good: 0.03 },
  finishingRts: { poor: -0.031, good: 0.03 },
};

/**
 * Team, lineup, and play-by-play rates are stored as percent points (57.6 means 57.6%).
 * Six-factor gaps use those same percentage points. RAPM and ratings stay plain numbers.
 * Offensive fouls drawn are omitted: the live figure is per 100 possessions, and the
 * published cutoff is per 36 minutes.
 */
const TEAM_BANDS: Record<string, Band> = {
  teamNet: { poor: -3.1, good: 3 },
  teamOff: { poor: 113.4, good: 117.5 },
  teamDef: { poor: 117, good: 113.5, lowerBetter: true },
  teamTs: { poor: 56.9, good: 59 },
  teamEfg: { poor: 53.4, good: 55.5 },
  teamDefEfg: { poor: 55.5, good: 53.5, lowerBetter: true },
  teamTov: { poor: 13.3, good: 12, lowerBetter: true },
  teamDefTov: { poor: 12, good: 13.3 },
  teamOreb: { poor: 23.9, good: 27.5 },
  teamDreb: { poor: 72.9, good: 75 },
  teamFtr: { poor: 23.9, good: 28 },
  teamDefFtr: { poor: 28, good: 23.9, lowerBetter: true },
  teamRim: { poor: 66.9, good: 73 },
  teamTpar: { poor: 38.9, good: 45 },
  lineupNetSwing: { poor: -3.1, good: 3 },
  onOffNetSwing: { poor: -3.1, good: 3 },
  sixFactor: { poor: -1.1, good: 1 },
  rapm: { poor: -1.1, good: 2 },
  passTov: { poor: 8, good: 5.5, lowerBetter: true },
  sTov: { poor: 7, good: 4.5, lowerBetter: true },
  ownMiss: { poor: 3.9, good: 8 },
  teamMiss: { poor: 2.9, good: 7 },
};

const DECIMAL_PERCENT = new Set([
  "ts", "rts", "efg", "fgPct", "fg3Pct", "ftPct", "tpar", "ftr", "tovPct", "tovEcon", "ballSecurity",
  "astPct", "usgPct", "onBall", "orebPct", "drbPct", "dfgDiff", "rimDiff", "rimPressure",
  "creationFreq", "spacingFreq", "transitionFreq", "finishingFreq",
  "creationRts", "spacingRts", "transitionRts", "finishingRts",
]);

const TWO_DECIMALS = new Set(["astTo", "pa1m"]);

/** Round to the figure the desk prints, so a displayed 10.5% or 4.5 uses that printed cutoff. */
function displayedValue(metricKey: string, value: number): number {
  if (DECIMAL_PERCENT.has(metricKey)) return Math.round(value * 1000) / 1000;
  if (TWO_DECIMALS.has(metricKey)) return Math.round(value * 100) / 100;
  return Math.round(value * 10) / 10;
}

const UNCOLORED = new Set([
  "pace",
  "gp",
  "min",
  "poss",
  "sample",
  "time",
  "support",
  "record",
  "rank",
  "ofd",
]);

function tierFromBand(band: Band, value: number): PercentileTier {
  if (band.lowerBetter) {
    if (value >= band.poor) return "low";
    if (value <= band.good) return "high";
    return "mid";
  }
  if (value <= band.poor) return "low";
  if (value >= band.good) return "high";
  return "mid";
}

/** Color a metric from its stored value. Missing values and unlisted metrics stay uncolored. */
export function metricTier(metricKey: string, value: number | null | undefined): PercentileTier | null {
  if (value == null || !Number.isFinite(value)) return null;
  if (UNCOLORED.has(metricKey)) return null;
  const shown = displayedValue(metricKey, value);
  if (metricKey === "rimPressure") return tierFromBand(PLAYER_BANDS.rimDiff, shown);
  const band = PLAYER_BANDS[metricKey] ?? TEAM_BANDS[metricKey];
  if (!band) return null;
  return tierFromBand(band, shown);
}

export function percentileOrdinal(pct: number): string {
  const value = Math.round(pct);
  const mod100 = value % 100;
  const mod10 = value % 10;
  const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th";
  return `${value}${suffix}`;
}
