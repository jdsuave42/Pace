import { cacheGet, cacheSet, dedupe, TTL, waitForUpstreamSlot } from "./cache";
import { NBA_DESK_SEASON, type SeasonSplit } from "./season";

/**
 * Server-side BALLDONTLIE GOAT client.
 * Live reads turn on whenever BALLDONTLIE_API_KEY is set.
 * The API key is read only on the server and is never sent to the browser.
 */
export const GOAT_ENDPOINTS = {
  seasonAverages: "/nba/v1/season_averages",
  teamSeasonAverages: "/nba/v1/team_season_averages",
  advancedV2: "/nba/v2/stats/advanced",
  shotDefense: "/nba/v1/stats/defense",
  shootingSplits: "/nba/v1/stats/shooting",
  lineups: "/nba/v1/lineups",
  lineupStats: "/nba/v1/lineup_stats",
  games: "/v1/games",
  teams: "/v1/teams",
  stats: "/v1/stats",
  plays: "/v1/plays",
  standings: "/v1/standings",
  activePlayers: "/v1/players/active",
} as const;

export type GoatCategory =
  | "general"
  | "tracking"
  | "defense"
  | "shooting"
  | "playtype"
  | "hustle"
  | "shotdashboard";

type PageBody = {
  data?: unknown[];
  meta?: { next_cursor?: number | null };
};

export function apiKey(): string {
  return process.env.BALLDONTLIE_API_KEY?.trim() ?? "";
}

export function goatEnabled(): boolean {
  return apiKey() !== "";
}

export function goatSeasonType(split: SeasonSplit): "regular" | "playoffs" {
  return split === "ps" ? "playoffs" : "regular";
}

export async function goatGet<T>(path: string, ttlMs = TTL.averages): Promise<T | null> {
  if (!goatEnabled()) return null;
  const cacheKey = `goat:${path}`;
  const cached = cacheGet<T>(cacheKey);
  if (cached !== undefined) return cached;
  return dedupe(cacheKey, async () => {
    const again = cacheGet<T>(cacheKey);
    if (again !== undefined) return again;
    const key = apiKey();
    if (!key) return null;
    if (!(await waitForUpstreamSlot())) return null;
    const res = await fetch(`https://api.balldontlie.io${path}`, {
      headers: { Authorization: key },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const body = (await res.json()) as T;
    cacheSet(cacheKey, body, ttlMs);
    return body;
  });
}

export async function goatPages(path: string, ttlMs = TTL.averages, maxPages = 20): Promise<unknown[] | null> {
  const rows: unknown[] = [];
  let cursor: number | null = null;
  for (let page = 0; page < maxPages; page += 1) {
    const join = path.includes("?") ? "&" : "?";
    const cursorQ: string = cursor ? `${join}cursor=${cursor}` : "";
    const body: PageBody | null = await goatGet<PageBody>(`${path}${cursorQ}`, ttlMs);
    if (!body) return page === 0 ? null : rows;
    rows.push(...(body.data ?? []));
    cursor = body.meta?.next_cursor ?? null;
    if (!cursor) break;
  }
  return rows;
}

function seasonQuery(season: number, split: SeasonSplit, type?: string): string {
  const params = new URLSearchParams({
    season: String(season),
    season_type: goatSeasonType(split),
    per_page: "100",
  });
  if (type) params.set("type", type);
  return params.toString();
}

export async function fetchGoatSeasonAverages(
  season: number,
  split: SeasonSplit,
  category: GoatCategory,
  type?: string,
  playerIds?: number[],
  ttlMs = TTL.averages,
): Promise<unknown[] | null> {
  const params = new URLSearchParams(seasonQuery(season, split, type));
  for (const id of playerIds ?? []) params.append("player_ids[]", String(id));
  return goatPages(`${GOAT_ENDPOINTS.seasonAverages}/${category}?${params}`, ttlMs);
}

export async function fetchGoatTeamSeasonAverages(
  season: number,
  split: SeasonSplit,
  category: GoatCategory,
  type?: string,
  ttlMs = TTL.averages,
): Promise<unknown[] | null> {
  return goatPages(`${GOAT_ENDPOINTS.teamSeasonAverages}/${category}?${seasonQuery(season, split, type)}`, ttlMs);
}

export async function fetchGoatGames(dates: string[]): Promise<unknown[] | null> {
  const params = new URLSearchParams({ per_page: "100" });
  for (const date of dates) params.append("dates[]", date);
  return goatPages(`${GOAT_ENDPOINTS.games}?${params}`, TTL.games, 4);
}

export async function fetchGoatTeamGames(season: number, teamId: number, postseason: boolean): Promise<unknown[] | null> {
  const params = new URLSearchParams({
    per_page: "100",
    postseason: postseason ? "true" : "false",
  });
  params.append("seasons[]", String(season));
  params.append("team_ids[]", String(teamId));
  return goatPages(`${GOAT_ENDPOINTS.games}?${params}`, TTL.averages, 6);
}

export async function fetchGoatBoxScore(gameId: number): Promise<unknown[] | null> {
  const params = new URLSearchParams({ per_page: "100" });
  params.append("game_ids[]", String(gameId));
  return goatPages(`${GOAT_ENDPOINTS.stats}?${params}`, TTL.box, 4);
}

export async function fetchGoatLineupStats(gameIds: number[], teamId?: number): Promise<unknown[] | null> {
  if (!gameIds.length) return [];
  const params = new URLSearchParams({ per_page: "100" });
  for (const id of gameIds) params.append("game_ids[]", String(id));
  if (teamId) params.append("team_ids[]", String(teamId));
  return goatPages(`${GOAT_ENDPOINTS.lineupStats}?${params}`, TTL.lineups, 8);
}

export async function fetchGoatLineupStatsSeason(
  season: number,
  teamId: number,
  split: SeasonSplit,
): Promise<unknown[] | null> {
  const params = new URLSearchParams({
    per_page: "100",
    season_type: goatSeasonType(split),
  });
  params.append("seasons[]", String(season));
  params.append("team_ids[]", String(teamId));
  return goatPages(`${GOAT_ENDPOINTS.lineupStats}?${params}`, season < NBA_DESK_SEASON ? TTL.history : TTL.lineups, 24);
}

export async function fetchGoatPlays(gameId: number): Promise<unknown[] | null> {
  return goatPages(`${GOAT_ENDPOINTS.plays}?game_id=${gameId}&per_page=100`, TTL.plays, 12);
}

export async function fetchGoatGameLineups(gameIds: number[]): Promise<unknown[] | null> {
  if (!gameIds.length) return [];
  const params = new URLSearchParams({ per_page: "100" });
  for (const id of gameIds.slice(0, 25)) params.append("game_ids[]", String(id));
  return goatPages(`${GOAT_ENDPOINTS.lineups}?${params}`, TTL.lineups, 6);
}

export async function fetchGoatStandings(season: number): Promise<unknown[] | null> {
  const body = await goatGet<PageBody>(`${GOAT_ENDPOINTS.standings}?season=${season}`, TTL.averages);
  return body?.data ?? null;
}

export async function fetchGoatTeams(): Promise<unknown[] | null> {
  const body = await goatGet<PageBody>(`${GOAT_ENDPOINTS.teams}?per_page=100`, TTL.directory);
  return body?.data ?? null;
}

export async function fetchGoatActivePlayers(): Promise<unknown[] | null> {
  return goatPages(`${GOAT_ENDPOINTS.activePlayers}?per_page=100`, TTL.directory, 8);
}

export async function fetchGoatAdvancedV2(season: number, split: SeasonSplit): Promise<unknown[] | null> {
  const params = new URLSearchParams({
    season_type: goatSeasonType(split),
    period: "0",
    per_page: "100",
  });
  params.append("seasons[]", String(season));
  return goatPages(`${GOAT_ENDPOINTS.advancedV2}?${params}`, TTL.averages, 20);
}

export async function fetchGoatShotDefense(season: number, split: SeasonSplit): Promise<unknown[] | null> {
  return fetchGoatSeasonAverages(season, split, "defense", "overall");
}

export async function fetchGoatShootingSplits(season: number, split: SeasonSplit): Promise<unknown[] | null> {
  return fetchGoatSeasonAverages(season, split, "shooting", "by_zone");
}
