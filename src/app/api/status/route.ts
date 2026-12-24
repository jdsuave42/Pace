import { keyConfigured } from "@/lib/balldontlie";
import { goatEnabled, goatFailureMessage } from "@/lib/nba-goat";
import { GOAT_MAX_PER_MIN, TTL, cacheHydrate, cachePeek } from "@/lib/cache";
import { cachedUpdatedAt, kickFreshness } from "@/lib/nba-refresh";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload } from "@/lib/types";
import mlb from "@/data/mlb.json";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET() {
  finishInBackground();
  const key = keyConfigured();
  if (key) kickFreshness();
  const season = nbaLatestSeason();
  // A new server instance has empty memory, so ask the shared cache before reporting "pending".
  await Promise.all([cacheHydrate(`meta:counts:${season}:rs`), cacheHydrate("refresh:updatedAt")]);
  const desk = cachePeek<AnalyticsPayload>(`desk:${season}:rs`);
  const built = desk?.players.length || cachePeek<{ players?: number }>(`meta:counts:${season}:rs`)?.players;
  const live = goatEnabled() && Boolean(built);
  return Response.json({
    nbaMode: live ? "live" : key ? "live" : "sample",
    nbaLabel: live ? `Live ${nbaSeasonLabel(season)}` : key ? "Live BALLDONTLIE" : "Sample Analytics Dataset",
    keyConfigured: key,
    seasonAverages: live ? "live" : key ? "pending" : "unavailable",
    mlbSeason: mlb.season,
    updatedAt: desk?.updatedAt || cachedUpdatedAt() || undefined,
    lastError: goatFailureMessage(),
    cache: {
      gamesTtlSec: Math.round(TTL.games / 1000),
      directoryTtlSec: Math.round(TTL.directory / 1000),
      maxUpstreamPerMin: GOAT_MAX_PER_MIN,
    },
  });
}
