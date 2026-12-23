function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

/** Opponent or club turnover rate on the used-play scale, in percentage points. */
export function turnoverRatePct(tov: number | undefined, fga: number | undefined, fta: number | undefined, fallbackPct?: number): number | undefined {
  if (tov != null && fga != null) {
    const plays = fga + 0.44 * (fta ?? 0) + tov;
    if (plays > 0) return (tov / plays) * 100;
  }
  if (fallbackPct == null || !Number.isFinite(fallbackPct)) return undefined;
  return Math.abs(fallbackPct) <= 1.5 ? fallbackPct * 100 : fallbackPct;
}

/** League-average TOV% from the clubs on the board. */
export function leagueTurnoverAverage(rows: Array<{ tov: number }>): number {
  const vals = rows.map((row) => row.tov).filter((value) => Number.isFinite(value));
  if (!vals.length) return Number.NaN;
  return round1(vals.reduce((sum, value) => sum + value, 0) / vals.length);
}

/** dTOV influence: opponent TOV% minus league-average TOV%, in signed percentage points. */
export function dtovInfluence(oppTovPct: number | undefined, leagueTovPct: number): number {
  if (oppTovPct == null || !Number.isFinite(oppTovPct) || !Number.isFinite(leagueTovPct)) return Number.NaN;
  return round1(round1(oppTovPct) - leagueTovPct);
}

export function applyDtovInfluence<T extends { abbr: string; tov: number; dtov: number }>(
  rows: T[],
  oppTovPct: Map<string, number>,
): T[] {
  const league = leagueTurnoverAverage(rows);
  return rows.map((row) => ({
    ...row,
    dtov: dtovInfluence(oppTovPct.get(row.abbr), league),
  }));
}
