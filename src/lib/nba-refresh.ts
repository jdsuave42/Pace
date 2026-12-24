import { cacheExpirePrefixAsync, cacheGet, cacheHydrateMany, cacheSet, dedupe, TTL } from "./cache";
import { upstashGet } from "./upstash-cache";
import {
  fetchGoatBoxScore,
  fetchGoatGameLineups,
  fetchGoatGames,
  fetchGoatLineupStats,
  fetchGoatLineupStatsSeason,
  fetchGoatPlays,
  fetchGoatSeasonAverages,
  fetchGoatTeamSeasonAverages,
  fetchGoatTeams,
  goatEnabled,
  withGoatPriority,
} from "./nba-goat";
import {
  dueSyncSlot,
  etToday,
  isFinalGame,
  newlyFinalIds,
  shiftDate,
  type GameLike,
  type SyncSlot,
} from "./nba-goat-map";
import { parseFinishedGame } from "./nba-play-engine";
import { nbaLatestSeason } from "./season";
import { isNbaMatchup } from "./nba-teams";

type RefreshState = {
  ingested: Set<number>;
  lineupReady: Set<number>;
  lastPoll: number;
  updatedAt: string;
  seasonDirtyUntil: number;
  lastExpire: number;
  syncDone: Partial<Record<SyncSlot, string>>;
  backfillDone: boolean;
  backfillCursor: number;
  lineupBackfillCursor: number;
};

const store = globalThis as unknown as { ppRefresh?: RefreshState };

const HISTORY_FIRST_SEASON = 2020;
const DIRTY_RECHECK_MS = 15 * 60 * 1000;

const SLOW_AVERAGES: Array<{ category: "tracking" | "playtype" | "defense" | "shooting" | "hustle" | "general"; type?: string }> = [
  { category: "general", type: "base" },
  { category: "general", type: "advanced" },
  { category: "general", type: "usage" },
  { category: "tracking", type: "passing" },
  { category: "tracking", type: "possessions" },
  { category: "playtype", type: "isolation" },
  { category: "playtype", type: "spotup" },
  { category: "playtype", type: "transition" },
  { category: "playtype", type: "cut" },
  { category: "playtype", type: "prrollman" },
  { category: "playtype", type: "prballhandler" },
  { category: "defense", type: "overall" },
  { category: "defense", type: "less_than_6ft" },
  { category: "shooting", type: "by_zone" },
  { category: "hustle" },
];

function state(): RefreshState {
  store.ppRefresh ??= {
    ingested: new Set(),
    lineupReady: new Set(),
    lastPoll: 0,
    updatedAt: "",
    seasonDirtyUntil: 0,
    lastExpire: 0,
    syncDone: {},
    backfillDone: false,
    backfillCursor: 0,
    lineupBackfillCursor: 0,
  };
  return store.ppRefresh;
}

type SharedRefresh = {
  lastPoll: number;
  updatedAt: string;
  syncDone: Partial<Record<SyncSlot, string>>;
  backfillDone: boolean;
  backfillCursor?: number;
  lineupBackfillCursor?: number;
  seasonDirtyUntil: number;
  lastExpire: number;
};

const SHARED_KEY = "refresh:shared";

/**
 * On Vercel each server instance starts with empty memory. The refresh bookkeeping is shared
 * through Upstash so a new instance does not repeat a poll, a slow sync or a backfill that
 * another instance already ran.
 */
async function loadShared(): Promise<void> {
  const remote = await upstashGet(SHARED_KEY);
  const shared = remote?.value as Partial<SharedRefresh> | undefined;
  if (!shared) return;
  const local = state();
  local.lastPoll = Math.max(local.lastPoll, shared.lastPoll ?? 0);
  if ((shared.updatedAt ?? "") > local.updatedAt) local.updatedAt = shared.updatedAt ?? local.updatedAt;
  for (const [slot, date] of Object.entries(shared.syncDone ?? {}) as Array<[SyncSlot, string | undefined]>) {
    if (date && (!local.syncDone[slot] || date > (local.syncDone[slot] ?? ""))) local.syncDone[slot] = date;
  }
  local.backfillDone ||= Boolean(shared.backfillDone);
  local.backfillCursor = Math.max(local.backfillCursor, shared.backfillCursor ?? 0);
  local.lineupBackfillCursor = Math.max(local.lineupBackfillCursor, shared.lineupBackfillCursor ?? 0);
  local.seasonDirtyUntil = Math.max(local.seasonDirtyUntil, shared.seasonDirtyUntil ?? 0);
  local.lastExpire = shared.lastExpire ?? local.lastExpire;
}

function saveShared(): void {
  const local = state();
  const shared: SharedRefresh = {
    lastPoll: local.lastPoll,
    updatedAt: local.updatedAt,
    syncDone: local.syncDone,
    backfillDone: local.backfillDone,
    backfillCursor: local.backfillCursor,
    lineupBackfillCursor: local.lineupBackfillCursor,
    seasonDirtyUntil: local.seasonDirtyUntil,
    lastExpire: local.lastExpire,
  };
  cacheSet(SHARED_KEY, shared, TTL.history);
}

/** A game counts as ingested when its box score is already in the shared cache. */
async function rememberIngested(ids: number[]): Promise<void> {
  const local = state();
  const unknown = ids.filter((id) => !local.ingested.has(id) || !local.lineupReady.has(id));
  if (!unknown.length) return;
  await cacheHydrateMany(unknown.flatMap((id) => [`box:${id}`, `lineup-game:${id}`]));
  for (const id of unknown) {
    if (cacheGet(`box:${id}`)) local.ingested.add(id);
    if (cacheGet(`lineup-game:${id}`)) local.lineupReady.add(id);
  }
}

export function lastUpdatedAt(): string {
  return state().updatedAt;
}

export function markUpdated(at = new Date().toISOString()): void {
  state().updatedAt = at;
}

export function ingestedFinalIds(): number[] {
  return [...state().ingested];
}

/**
 * Boards and raw BALLDONTLIE pages are only marked stale, never deleted, so pages keep showing the
 * last good board while a new one is built from new data.
 */
async function invalidateDerived(): Promise<void> {
  state().lastExpire = Date.now();
  await Promise.all([
    cacheExpirePrefixAsync("desk:"),
    cacheExpirePrefixAsync("avg:"),
    cacheExpirePrefixAsync("power:"),
    cacheExpirePrefixAsync("lineup:"),
    cacheExpirePrefixAsync("goat:/nba/v1/season_averages"),
    cacheExpirePrefixAsync("goat:/nba/v1/team_season_averages"),
    cacheExpirePrefixAsync("goat:/nba/v1/lineup_stats"),
    cacheExpirePrefixAsync("goat:/nba/v1/lineups"),
    cacheExpirePrefixAsync("goat:/v1/standings"),
    cacheExpirePrefixAsync("goat:/v1/games"),
    cacheExpirePrefixAsync("goat:/v1/stats"),
  ]);
}

async function ingestFinal(gameId: number, homeId = 0, awayId = 0): Promise<void> {
  const box = await fetchGoatBoxScore(gameId);
  if (box) cacheSet(`box:${gameId}`, box, TTL.box);
  const lineups = await fetchGoatLineupStats([gameId]);
  if (lineups?.length) {
    cacheSet(`lineup-game:${gameId}`, lineups, TTL.lineups);
    state().lineupReady.add(gameId);
  }
  const gameLineups = await fetchGoatGameLineups([gameId]);
  if (gameLineups) cacheSet(`game-lineups:${gameId}`, gameLineups, TTL.lineups);
  const plays = await fetchGoatPlays(gameId);
  if (plays) cacheSet(`plays:${gameId}`, plays, TTL.finished);
  if (homeId && awayId) await parseFinishedGame({ id: gameId, homeId, awayId });
  if (box) cacheSet(`box:${gameId}`, box, TTL.finished);
  if (box) state().ingested.add(gameId);
}

async function syncSlowEndpoints(season: number): Promise<void> {
  await cacheExpirePrefixAsync("goat:/nba/v1/season_averages");
  await cacheExpirePrefixAsync("goat:/nba/v1/team_season_averages");
  for (const split of ["rs", "ps"] as const) {
    for (const item of SLOW_AVERAGES) {
      await fetchGoatSeasonAverages(season, split, item.category, item.type);
    }
    await fetchGoatTeamSeasonAverages(season, split, "general", "base");
    await fetchGoatTeamSeasonAverages(season, split, "general", "advanced");
    await fetchGoatTeamSeasonAverages(season, split, "shooting", "by_zone_base");
  }
}

/**
 * Load the next slice of past seasons. Only the scheduled job calls this, so page visits never
 * queue behind it, and the shared cursor lets each run carry on where the last one stopped.
 */
export async function advanceBackfill(): Promise<void> {
  if (!goatEnabled()) return;
  await loadShared();
  if (state().backfillDone) return;
  await dedupe("refresh:backfill", () => withGoatPriority("background", () => backfillHistoryNow()));
  saveShared();
}

async function backfillHistoryNow(): Promise<void> {
  const current = state();
  if (current.backfillDone) return;
  const seasons: number[] = [];
  for (let season = HISTORY_FIRST_SEASON; season < nbaLatestSeason(); season += 1) seasons.push(season);
  const jobs = seasons.flatMap((season) =>
    (["rs", "ps"] as const).flatMap((split) => SLOW_AVERAGES.map((item) => ({ season, split, item }))),
  );
  const slice = jobs.slice(current.backfillCursor, current.backfillCursor + 8);
  for (const job of slice) {
    await fetchGoatSeasonAverages(job.season, job.split, job.item.category, job.item.type, undefined, TTL.history);
  }
  current.backfillCursor += slice.length;
  if (current.backfillCursor < jobs.length) return;
  const teams = ((await fetchGoatTeams()) ?? []) as Array<{ id?: number }>;
  const lineupJobs = seasons.flatMap((season) =>
    teams.filter((team) => team.id).flatMap((team) =>
      (["rs", "ps"] as const).map((split) => ({ season, teamId: team.id as number, split })),
    ),
  );
  const lineupSlice = lineupJobs.slice(current.lineupBackfillCursor, current.lineupBackfillCursor + 4);
  for (const job of lineupSlice) {
    await fetchGoatLineupStatsSeason(job.season, job.teamId, job.split);
  }
  current.lineupBackfillCursor += lineupSlice.length;
  if (current.lineupBackfillCursor >= lineupJobs.length) {
    current.backfillDone = true;
    cacheSet("refresh:backfill", "done", TTL.history);
    saveShared();
  }
}

/**
 * Page visits run the light check. The twice-daily full reload takes minutes, longer than a visit
 * keeps a Vercel function alive, so only the scheduled job runs it.
 */
export async function ensureFreshness(now = new Date(), scheduled = false): Promise<{ updatedAt: string; refreshed: number[] }> {
  if (!goatEnabled()) return { updatedAt: state().updatedAt, refreshed: [] };
  const current = state();
  const slot = scheduled ? dueSyncSlot(now, current.syncDone) : null;
  if (Date.now() - current.lastPoll < TTL.games && current.updatedAt && !slot) {
    return { updatedAt: current.updatedAt, refreshed: [] };
  }
  return dedupe("refresh:poll", async () => {
    await loadShared();
    const latest = state();
    const due = scheduled ? dueSyncSlot(now, latest.syncDone) : null;
    if (Date.now() - latest.lastPoll < TTL.games && latest.updatedAt && !due) {
      return { updatedAt: latest.updatedAt, refreshed: [] };
    }
    // Claim this poll right away so other instances skip it while it runs.
    latest.lastPoll = Date.now();
    saveShared();
    const today = etToday(now);
    const yesterday = shiftDate(today, -1);
    const games = (((await fetchGoatGames([today, yesterday])) ?? []) as Array<GameLike & {
      home_team?: { id?: number; abbreviation?: string };
      visitor_team?: { id?: number; abbreviation?: string };
      home_team_id?: number;
      visitor_team_id?: number;
    }>).filter((game) => isNbaMatchup(
      game.home_team?.abbreviation,
      game.visitor_team?.abbreviation,
      game.home_team?.id ?? game.home_team_id,
      game.visitor_team?.id ?? game.visitor_team_id,
    ));
    await rememberIngested(games.filter((game) => isFinalGame(game)).map((game) => Number(game.id)).filter((id) => Number.isInteger(id) && id > 0));
    const fresh = newlyFinalIds(games, latest.ingested);
    const retryLineups = games
      .filter((game) => isFinalGame(game))
      .map((game) => Number(game.id))
      .filter((id) => Number.isInteger(id) && latest.ingested.has(id) && !latest.lineupReady.has(id));
    if (fresh.length) {
      // Record this before the slow part. If the function stops halfway, the next poll still
      // knows the boards are out of date.
      latest.seasonDirtyUntil = Date.now() + 6 * 60 * 60 * 1000;
      latest.lastExpire = 0;
      saveShared();
    }
    for (const id of [...fresh, ...retryLineups]) {
      const game = games.find((row) => Number(row.id) === id);
      await ingestFinal(
        id,
        Number(game?.home_team?.id ?? game?.home_team_id) || 0,
        Number(game?.visitor_team?.id ?? game?.visitor_team_id) || 0,
      );
    }
    if (fresh.length) {
      await cacheExpirePrefixAsync("goat:/nba/v1/season_averages");
      await cacheExpirePrefixAsync("goat:/nba/v1/team_season_averages");
      await cacheExpirePrefixAsync("goat:/nba/v1/lineup_stats");
      await cacheExpirePrefixAsync("goat:/nba/v1/lineups");
      await cacheExpirePrefixAsync("goat:/v1/games");
      await cacheExpirePrefixAsync("goat:/v1/stats");
      for (const split of ["rs", "ps"] as const) {
        const season = nbaLatestSeason();
        await fetchGoatSeasonAverages(season, split, "general", "base");
        await fetchGoatSeasonAverages(season, split, "general", "advanced");
        await fetchGoatSeasonAverages(season, split, "general", "usage");
        await fetchGoatTeamSeasonAverages(season, split, "general", "base");
        await fetchGoatTeamSeasonAverages(season, split, "general", "advanced");
      }
    }
    if (due) {
      await syncSlowEndpoints(nbaLatestSeason());
      latest.syncDone[due] = etToday(now);
    }
    // After games go final, BALLDONTLIE keeps correcting box scores for a while. Recheck every
    // 15 minutes in that window instead of on every 2.5-minute poll.
    const dirtyRecheck = Date.now() < latest.seasonDirtyUntil && Date.now() - latest.lastExpire >= DIRTY_RECHECK_MS;
    if (fresh.length || retryLineups.length || due || dirtyRecheck) {
      await invalidateDerived();
    }
    latest.lastPoll = Date.now();
    latest.updatedAt = new Date().toISOString();
    cacheSet("refresh:updatedAt", latest.updatedAt, TTL.averages);
    saveShared();
    return { updatedAt: latest.updatedAt, refreshed: fresh };
  });
}

/** Start the freshness check without holding the page response. */
export function kickFreshness(scheduled = false): void {
  if (!goatEnabled()) return;
  void ensureFreshness(new Date(), scheduled).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "refresh failed";
    console.error(`[balldontlie] freshness ${message}`);
  });
}

export function cachedUpdatedAt(): string {
  return state().updatedAt || cacheGet<string>("refresh:updatedAt") || "";
}
