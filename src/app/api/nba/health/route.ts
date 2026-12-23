import { externalCacheMode, goatQueueState } from "@/lib/cache";
import { goatEnabled } from "@/lib/nba-goat";
import { loadLiveDesk, loadLivePower } from "@/lib/nba-live";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function GET() {
  const season = nbaLatestSeason();
  const [desk, power] = goatEnabled()
    ? await Promise.all([loadLiveDesk(season, "rs"), loadLivePower(season, "rs")])
    : [null, null];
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
