export type SeasonSplit = "rs" | "ps";

export const NBA_LINEUP_FIRST_SEASON = 2019;
export const NBA_QUERY_FIRST_SEASON = 1996;
export const MLB_DESK_SEASON = 2025;

/** NBA season start year for a calendar date. October begins the new season. */
export function nbaSeasonFromClock(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  if (!Number.isInteger(year) || !Number.isInteger(month)) return 2026;
  return month >= 10 ? year : year - 1;
}

/** Active NBA desk season, derived from the current date. December 2026 is 2026-27. */
export const NBA_DESK_SEASON = nbaSeasonFromClock();

/** Latest season the live desk should use. */
export function nbaLatestSeason(now = new Date()): number {
  return nbaSeasonFromClock(now);
}

/** Fall back a season only when the current season genuinely returned no rows. */
export function seasonAfterEmptyCheck(latest: number, latestState: "yes" | "no" | "fail"): number {
  return latestState === "no" ? latest - 1 : latest;
}

export function nbaSeasonYears(from = NBA_LINEUP_FIRST_SEASON, to = NBA_DESK_SEASON): number[] {
  const start = Math.min(from, to);
  const end = Math.max(from, to);
  const years: number[] = [];
  for (let season = start; season <= end; season += 1) years.push(season);
  return years;
}

export function parseSplit(value: string | null | undefined): SeasonSplit {
  return value === "ps" || value === "postseason" ? "ps" : "rs";
}

export function parseSeason(value: string | null | undefined, fallback: number): number {
  if (!value) return fallback;
  const year = Number(value.slice(0, 4));
  return Number.isInteger(year) && year >= 1996 && year <= 2100 ? year : fallback;
}

export function nbaSeasonLabel(season: number): string {
  return `${season}-${String(season + 1).slice(2)}`;
}

export function splitLabel(split: SeasonSplit): string {
  return split === "ps" ? "Postseason" : "Regular season";
}

/** Query Lab floors stay high for finished seasons and scale down while the active season is young. */
export function nbaQueryFloors(season: number, now = new Date()): { minGames: string; minFloor: string } {
  const latest = nbaLatestSeason(now);
  if (season < latest) return { minGames: "40", minFloor: "24" };
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  const start = Date.UTC(season, 9, 20);
  const today = Date.UTC(year, month - 1, day);
  const weeks = Math.max(0, (today - start) / (7 * 24 * 60 * 60 * 1000));
  if (weeks < 2) return { minGames: "2", minFloor: "8" };
  if (weeks < 4) return { minGames: "6", minFloor: "12" };
  if (weeks < 8) return { minGames: "12", minFloor: "16" };
  if (weeks < 12) return { minGames: "22", minFloor: "20" };
  return { minGames: "40", minFloor: "24" };
}
