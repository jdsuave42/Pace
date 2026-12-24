import { AsyncLocalStorage } from "node:async_hooks";
import { cacheFresh, cacheGet, cacheHydrate, cachePeek, cacheSet, dedupe, enqueueGoat, pauseBackground, TTL, type GoatPriority } from "./cache";
import { nbaLatestSeason, type SeasonSplit } from "./season";

const goatPriorityStore = new AsyncLocalStorage<GoatPriority>();

/** Force the next BALLDONTLIE calls onto one queue lane, used for background warming. */
export function withGoatPriority<T>(priority: GoatPriority, work: () => Promise<T>): Promise<T> {
  return goatPriorityStore.run(priority, work);
}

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
  players: "/v1/players",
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
  meta?: { next_cursor?: number | string | null };
};

export type GoatFailure = {
  status: number;
  path: string;
  message: string;
  at: string;
};

export type GoatRateLimit = {
  limit: string | null;
  remaining: string | null;
  reset: string | null;
  retryAfter: string | null;
  status: number;
  path: string;
  at: string;
};

const goatState = globalThis as unknown as {
  ppGoatFailure?: GoatFailure | null;
  ppGoatRateLimit?: GoatRateLimit | null;
};

export function lastGoatRateLimit(): GoatRateLimit | null {
  return goatState.ppGoatRateLimit ?? null;
}

function rememberRateLimit(res: Response, path: string): void {
  const header = (name: string) => res.headers.get(name);
  goatState.ppGoatRateLimit = {
    limit: header("x-ratelimit-limit"),
    remaining: header("x-ratelimit-remaining"),
    reset: header("x-ratelimit-reset"),
    retryAfter: header("retry-after"),
    status: res.status,
    path: path.split("?")[0] ?? path,
    at: new Date().toISOString(),
  };
}

export function goatPriority(path: string): GoatPriority {
  const forced = goatPriorityStore.getStore();
  if (forced) return forced;
  const [clean, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  const season = Number(params.get("season") ?? params.get("seasons[]") ?? "");
  const historical = Number.isInteger(season) && season > 0 && season < nbaLatestSeason();
  if (/\/season_averages\/(tracking|playtype|hustle|defense|shooting|shotdashboard)\b/.test(clean ?? "")) return "background";
  if (/\/season_averages\/general\b/.test(clean ?? "") && params.get("type") === "usage") return "background";
  if (clean === "/v1/plays" || clean === "/nba/v1/plays" || clean === "/nba/v1/lineups") return "normal";
  if (historical) return "normal";
  if (
    clean === "/v1/teams" ||
    clean === "/nba/v1/teams" ||
    clean === "/v1/standings" ||
    clean === "/v1/players/active" ||
    clean === "/v1/players" ||
    /\/season_averages\/general\b/.test(clean ?? "") ||
    /\/team_season_averages\/general\b/.test(clean ?? "")
  ) {
    return "core";
  }
  return "normal";
}

function retryDelayMs(res: Response, attempt: number): number {
  const header = res.headers.get("retry-after");
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(30_000, Math.max(0, seconds * 1000));
    const when = Date.parse(header);
    if (Number.isFinite(when)) return Math.min(30_000, Math.max(0, when - Date.now()));
  }
  return [1500, 3000, 6000][Math.min(attempt, 2)] ?? 6000;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function lastGoatFailure(): GoatFailure | null {
  return goatState.ppGoatFailure ?? null;
}

export function goatFailureMessage(failure = lastGoatFailure()): string | null {
  if (!failure) return null;
  if (failure.status === 401 || failure.status === 403) {
    return `BALLDONTLIE API returned HTTP ${failure.status} — check your BALLDONTLIE_API_KEY in App Secrets.`;
  }
  if (failure.status === 429) {
    return "BALLDONTLIE API returned HTTP 429 — the GOAT rate limit paused this read. Retry in a moment.";
  }
  if (/timed out/i.test(failure.message)) {
    return `BALLDONTLIE API timed out on ${failure.path}.`;
  }
  const status = failure.status ? `HTTP ${failure.status}` : "a network error";
  return `BALLDONTLIE API returned ${status} for ${failure.path}. ${failure.message}`.trim();
}

function rememberFailure(status: number, path: string, message: string): void {
  const cleanPath = path.split("?")[0] ?? path;
  const cleanMessage = message.replace(/\s+/g, " ").trim().slice(0, 180);
  goatState.ppGoatFailure = {
    status,
    path: cleanPath,
    message: cleanMessage || "request failed",
    at: new Date().toISOString(),
  };
  console.error(`[balldontlie] ${status || "ERR"} ${cleanPath} ${goatState.ppGoatFailure.message}`);
}

function clearFailure(): void {
  goatState.ppGoatFailure = null;
}

export function apiKey(): string {
  return process.env.BALLDONTLIE_API_KEY?.trim() ?? "";
}

export function goatEnabled(): boolean {
  return apiKey() !== "";
}

export function goatSeasonType(split: SeasonSplit): "regular" | "playoffs" {
  return split === "ps" ? "playoffs" : "regular";
}

async function fetchGoatPath<T>(path: string, ttlMs: number): Promise<T | null> {
  const key = apiKey();
  if (!key) return null;
  const priority = goatPriority(path);
  return enqueueGoat(priority, async () => {
    const attempts = priority === "background" ? 3 : 4;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        const res = await fetch(`https://api.balldontlie.io${path}`, {
          headers: { Authorization: key },
          cache: "no-store",
          signal: AbortSignal.timeout(7000),
        });
        rememberRateLimit(res, path);
        if (res.status === 429) {
          if (priority === "background") {
            pauseBackground(1_500);
            if (attempt === attempts - 1) return null;
            await sleep(retryDelayMs(res, attempt));
            continue;
          }
          if (attempt < attempts - 1) {
            await sleep(retryDelayMs(res, attempt));
            continue;
          }
          rememberFailure(429, path, "rate limited after retries");
          return null;
        }
        if (!res.ok) {
          if (res.status >= 500 && attempt < attempts - 1) {
            await sleep(retryDelayMs(res, attempt));
            continue;
          }
          const body = await res.text().catch(() => "");
          if (priority !== "background") rememberFailure(res.status, path, body || res.statusText || "request failed");
          return null;
        }
        const body = (await res.json()) as T;
        cacheSet(`goat:${path}`, body, ttlMs);
        if (priority !== "background") clearFailure();
        return body;
      } catch (error) {
        const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
        if (attempt < attempts - 1) {
          await sleep([1500, 3000, 6000][Math.min(attempt, 2)] ?? 6000);
          continue;
        }
        if (priority === "background") return null;
        rememberFailure(0, path, timedOut ? "timed out" : error instanceof Error ? error.message : "network error");
        return null;
      }
    }
    return null;
  });
}

function feedsBoard(path: string): boolean {
  return /^\/(nba\/v1\/(season_averages|team_season_averages|lineup_stats|lineups)|v1\/(standings|games|stats))\b/.test(path);
}

export async function goatGet<T>(path: string, ttlMs = TTL.averages, fresh = false): Promise<T | null> {
  if (!goatEnabled()) return null;
  const cacheKey = `goat:${path}`;
  if (!fresh) await cacheHydrate(cacheKey);
  if (!fresh && cacheFresh(cacheKey)) return cacheGet<T>(cacheKey) ?? null;
  const stale = fresh ? undefined : cachePeek<T>(cacheKey);
  if (stale !== undefined && feedsBoard(path)) {
    // Boards already serve their own last copy while they rebuild. Building from an old page here
    // would store old figures as new for another six hours, so wait and keep the old page as a spare.
    return (await dedupe(cacheKey, () => fetchGoatPath<T>(path, ttlMs))) ?? stale;
  }
  if (stale !== undefined) {
    void dedupe(cacheKey, () => fetchGoatPath<T>(path, ttlMs));
    return stale;
  }
  return dedupe(fresh ? `${cacheKey}:fresh` : cacheKey, async () => {
    if (!fresh && cacheFresh(cacheKey)) return cacheGet<T>(cacheKey) ?? null;
    return fetchGoatPath<T>(path, ttlMs);
  });
}

/**
 * Follow `meta.next_cursor` until it is absent. The page ceiling only stops a broken cursor loop.
 * A list with a missing page returns null: a partial list would drop players without any warning.
 * Pages that did arrive stay cached, so the next try only fetches what is missing.
 */
export async function goatPages(path: string, ttlMs = TTL.averages, maxPages = 200): Promise<unknown[] | null> {
  const rows: unknown[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < maxPages; page += 1) {
    const join = path.includes("?") ? "&" : "?";
    const cursorQ: string = cursor ? `${join}cursor=${encodeURIComponent(cursor)}` : "";
    if (page > 0 && goatPriority(path) === "background") {
      await new Promise((resolve) => setTimeout(resolve, 750));
    }
    const body: PageBody | null = await goatGet<PageBody>(`${path}${cursorQ}`, ttlMs);
    if (!body) return null;
    if (!Array.isArray(body.data)) {
      rememberFailure(200, path, "response was missing a data array");
      return null;
    }
    rows.push(...body.data);
    const next = body.meta?.next_cursor;
    cursor = next == null || next === "" ? null : String(next);
    if (!cursor) break;
  }
  if (cursor) rememberFailure(200, path, "pagination stopped before next_cursor was empty");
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
  return goatPages(`${GOAT_ENDPOINTS.seasonAverages}/${category}?${params}`, ttlMs, 200);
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
  return goatPages(`${GOAT_ENDPOINTS.lineupStats}?${params}`, season < nbaLatestSeason() ? TTL.history : TTL.lineups, 24);
}

export async function fetchGoatPlays(gameId: number, ttlMs = TTL.plays): Promise<unknown[] | null> {
  return goatPages(`${GOAT_ENDPOINTS.plays}?game_id=${gameId}&per_page=100`, ttlMs, 12);
}

export async function fetchGoatGameLineups(gameIds: number[], ttlMs = TTL.lineups): Promise<unknown[] | null> {
  if (!gameIds.length) return [];
  const params = new URLSearchParams({ per_page: "100" });
  for (const id of gameIds.slice(0, 25)) params.append("game_ids[]", String(id));
  return goatPages(`${GOAT_ENDPOINTS.lineups}?${params}`, ttlMs, 6);
}

export async function fetchGoatStandings(season: number): Promise<unknown[] | null> {
  const body = await goatGet<PageBody>(`${GOAT_ENDPOINTS.standings}?season=${season}`, TTL.averages);
  return body?.data ?? null;
}

export async function fetchGoatTeams(): Promise<unknown[] | null> {
  const body = await goatGet<PageBody>(`${GOAT_ENDPOINTS.teams}?per_page=100`, TTL.directory);
  if (body?.data?.length) return body.data;
  const fallback = await goatGet<PageBody>(`/nba/v1/teams?per_page=100`, TTL.directory);
  return fallback?.data ?? body?.data ?? null;
}

export async function fetchGoatActivePlayers(): Promise<unknown[] | null> {
  return goatPages(`${GOAT_ENDPOINTS.activePlayers}?per_page=100`, TTL.directory, 200);
}

export async function fetchGoatPlayersByIds(ids: number[]): Promise<unknown[] | null> {
  const unique = [...new Set(ids.filter((id) => Number.isInteger(id) && id > 0))];
  if (!unique.length) return [];
  const rows: unknown[] = [];
  for (let index = 0; index < unique.length; index += 100) {
    const chunk = unique.slice(index, index + 100);
    const params = new URLSearchParams({ per_page: "100" });
    for (const id of chunk) params.append("player_ids[]", String(id));
    const page = await goatPages(`${GOAT_ENDPOINTS.players}?${params}`, TTL.directory, 20);
    if (!page) return rows.length ? rows : null;
    rows.push(...page);
  }
  return rows;
}

export async function probeGoatSeason(season: number): Promise<"yes" | "no" | "fail"> {
  const params = new URLSearchParams({
    season: String(season),
    season_type: "regular",
    type: "base",
    per_page: "1",
  });
  const body = await goatGet<PageBody>(`${GOAT_ENDPOINTS.seasonAverages}/general?${params}`, TTL.averages, true);
  if (!body || !Array.isArray(body.data)) return "fail";
  return body.data.length ? "yes" : "no";
}

export async function fetchGoatStatsWindow(season: number, start: string, end: string): Promise<unknown[] | null> {
  const params = new URLSearchParams({
    per_page: "100",
    season_type: "regular",
    start_date: start,
    end_date: end,
  });
  params.append("seasons[]", String(season));
  return goatPages(`${GOAT_ENDPOINTS.stats}?${params}`, TTL.averages, 200);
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
