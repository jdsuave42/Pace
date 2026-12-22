import { cacheGet, cacheSet, takeUpstreamSlot, TTL } from "./cache";
import type { SeasonSplit } from "./season";

/**
 * Server-side BALLDONTLIE GOAT drop-in map.
 * The desk stays on sample data until BALLDONTLIE_TIER=goat.
 * The API key is read only on the server and is never sent to the browser.
 */
export const GOAT_ENDPOINTS = {
  seasonAverages: "/nba/v1/season_averages",
  teamSeasonAverages: "/nba/v1/team_season_averages",
  advancedV2: "/nba/v2/stats/advanced",
  shotDefense: "/nba/v1/stats/defense",
  shootingSplits: "/nba/v1/stats/shooting",
  lineups: "/nba/v1/lineups",
} as const;

export type GoatCategory =
  | "general"
  | "tracking"
  | "defense"
  | "shooting"
  | "playtype"
  | "hustle";

export function goatEnabled(): boolean {
  return process.env.BALLDONTLIE_TIER?.trim().toLowerCase() === "goat" && Boolean(process.env.BALLDONTLIE_API_KEY?.trim());
}

export function goatSeasonType(split: SeasonSplit): "regular" | "playoffs" {
  return split === "ps" ? "playoffs" : "regular";
}

async function goatGet(path: string): Promise<unknown | null> {
  if (!goatEnabled()) return null;
  const key = process.env.BALLDONTLIE_API_KEY?.trim() ?? "";
  if (!key || !takeUpstreamSlot()) return null;
  const cached = cacheGet<unknown>(`goat:${path}`);
  if (cached) return cached;
  const res = await fetch(`https://api.balldontlie.io${path}`, {
    headers: { Authorization: key },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = await res.json();
  cacheSet(`goat:${path}`, body, TTL.averages);
  return body;
}

export async function fetchGoatSeasonAverages(season: number, split: SeasonSplit, category: GoatCategory, type: string): Promise<unknown | null> {
  const params = new URLSearchParams({
    season: String(season),
    season_type: goatSeasonType(split),
    type,
    per_page: "100",
  });
  return goatGet(`${GOAT_ENDPOINTS.seasonAverages}/${category}?${params}`);
}

export async function fetchGoatTeamSeasonAverages(season: number, split: SeasonSplit, category: GoatCategory, type: string): Promise<unknown | null> {
  const params = new URLSearchParams({
    season: String(season),
    season_type: goatSeasonType(split),
    type,
    per_page: "100",
  });
  return goatGet(`${GOAT_ENDPOINTS.teamSeasonAverages}/${category}?${params}`);
}

export async function fetchGoatAdvancedV2(season: number, split: SeasonSplit): Promise<unknown | null> {
  const params = new URLSearchParams({
    "seasons[]": String(season),
    season_type: goatSeasonType(split),
    period: "0",
    per_page: "100",
  });
  return goatGet(`${GOAT_ENDPOINTS.advancedV2}?${params}`);
}

export async function fetchGoatShotDefense(season: number, split: SeasonSplit): Promise<unknown | null> {
  const params = new URLSearchParams({
    season: String(season),
    season_type: goatSeasonType(split),
    type: "overall",
    per_page: "100",
  });
  return goatGet(`${GOAT_ENDPOINTS.shotDefense}?${params}`);
}

export async function fetchGoatGameLineups(gameIds: number[]): Promise<unknown | null> {
  if (!gameIds.length) return null;
  const params = new URLSearchParams({ per_page: "100" });
  for (const id of gameIds.slice(0, 25)) params.append("game_ids[]", String(id));
  return goatGet(`${GOAT_ENDPOINTS.lineups}?${params}`);
}

export async function fetchGoatShootingSplits(season: number, split: SeasonSplit): Promise<unknown | null> {
  const params = new URLSearchParams({
    season: String(season),
    season_type: goatSeasonType(split),
    type: "defender_distance",
    per_page: "100",
  });
  return goatGet(`${GOAT_ENDPOINTS.shootingSplits}?${params}`);
}
