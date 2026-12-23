import { cacheHydrateMany, cachePeek, externalCacheMode, goatQueueState } from "@/lib/cache";
import { goatEnabled } from "@/lib/nba-goat";
import { loadLiveDesk, loadLivePower } from "@/lib/nba-live";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload } from "@/lib/types";

export const dynamic = "force-dynamic";

/**
 * Every page calls this on load, so it only reads what is already built. If a board is
 * missing it starts the build in the background instead of holding the response.
 */
export async function GET() {
  const season = nbaLatestSeason();
  const deskKey = `desk:${season}:rs`;
  const powerKey = `power:dtov:${season}:rs`;
  let desk: AnalyticsPayload | undefined;
  let power: { teams?: unknown[] } | undefined;
  if (goatEnabled()) {
    await cacheHydrateMany([deskKey, powerKey]);
    desk = cachePeek<AnalyticsPayload>(deskKey);
    power = cachePeek<{ teams?: unknown[] }>(powerKey);
    if (!desk?.players.length) void loadLiveDesk(season, "rs").catch(() => null);
    if (!power?.teams?.length) void loadLivePower(season, "rs").catch(() => null);
  }
  return Response.json({
    hasKey: goatEnabled(),
    externalCache: externalCacheMode(),
    seasonUsed: desk?.season ?? season,
    activeSeason: desk?.season ?? season,
    activeSeasonLabel: nbaSeasonLabel(desk?.season ?? season),
    teamsCount: power?.teams?.length ?? 0,
    playersCount: desk?.players.length ?? 0,
    queue: goatQueueState(),
  }, { headers: { "cache-control": "no-store" } });
}
