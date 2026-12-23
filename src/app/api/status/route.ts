import { keyConfigured } from "@/lib/balldontlie";
import { loadAnalytics } from "@/lib/analytics";
import { GOAT_MAX_PER_MIN, TTL } from "@/lib/cache";
import { cachedUpdatedAt, ensureFreshness } from "@/lib/nba-refresh";
import mlb from "@/data/mlb.json";

export const dynamic = "force-dynamic";

export async function GET() {
  const key = keyConfigured();
  if (key) await ensureFreshness();
  const desk = await loadAnalytics("nba");
  return Response.json({
    nbaMode: desk.mode === "live" ? "live" : "sample",
    nbaLabel: desk.modeLabel,
    keyConfigured: key,
    seasonAverages: desk.mode === "live" ? "live" : "unavailable",
    mlbSeason: mlb.season,
    updatedAt: desk.updatedAt || cachedUpdatedAt() || undefined,
    cache: {
      gamesTtlSec: Math.round(TTL.games / 1000),
      directoryTtlSec: Math.round(TTL.directory / 1000),
      maxUpstreamPerMin: GOAT_MAX_PER_MIN,
    },
  });
}
