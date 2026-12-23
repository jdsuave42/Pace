import { cacheHydrate, cachePeek, externalCacheMode, goatQueueState } from "@/lib/cache";
import { goatEnabled } from "@/lib/nba-goat";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";

export const dynamic = "force-dynamic";

export async function GET() {
  const season = nbaLatestSeason();
  await Promise.all([
    cacheHydrate(`desk:${season}:rs`),
    cacheHydrate(`power:dtov:${season}:rs`),
  ]);
  const desk = cachePeek<AnalyticsPayload>(`desk:${season}:rs`);
  const power = cachePeek<{ teams?: TeamPower[] }>(`power:dtov:${season}:rs`);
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
