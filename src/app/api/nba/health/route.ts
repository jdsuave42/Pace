import { cacheHydrate, cachePeek, cacheSetAndWait, externalCacheMode, goatQueueState } from "@/lib/cache";
import { goatEnabled } from "@/lib/nba-goat";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET() {
  finishInBackground();
  const season = nbaLatestSeason();
  await Promise.all([
    cacheHydrate(`meta:counts:${season}:rs`),
    cacheHydrate(`meta:power:${season}:rs`),
  ]);
  let playersCount = cachePeek<{ players?: number }>(`meta:counts:${season}:rs`)?.players ?? 0;
  let teamsCount = cachePeek<{ teams?: number }>(`meta:power:${season}:rs`)?.teams ?? 0;
  if (!playersCount || !teamsCount) {
    await Promise.all([
      cacheHydrate(`desk:${season}:rs`),
      cacheHydrate(`power:dtov:${season}:rs`),
    ]);
    playersCount = playersCount || cachePeek<AnalyticsPayload>(`desk:${season}:rs`)?.players.length || 0;
    teamsCount = teamsCount || cachePeek<{ teams?: TeamPower[] }>(`power:dtov:${season}:rs`)?.teams?.length || 0;
    if (playersCount) await cacheSetAndWait(`meta:counts:${season}:rs`, { players: playersCount }, 6 * 60 * 60 * 1000);
    if (teamsCount) await cacheSetAndWait(`meta:power:${season}:rs`, { teams: teamsCount }, 6 * 60 * 60 * 1000);
  }
  return Response.json({
    hasKey: goatEnabled(),
    externalCache: externalCacheMode(),
    seasonUsed: season,
    activeSeason: season,
    activeSeasonLabel: nbaSeasonLabel(season),
    teamsCount,
    playersCount,
    queue: goatQueueState(),
  }, { headers: { "cache-control": "no-store" } });
}
