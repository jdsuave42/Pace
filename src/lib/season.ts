export type SeasonSplit = "rs" | "ps";

export const NBA_DESK_SEASON = 2025;
export const NBA_LINEUP_FIRST_SEASON = 2019;
export const MLB_DESK_SEASON = 2025;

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
