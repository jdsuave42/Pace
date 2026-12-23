import { externalCacheMode, goatQueueState } from "@/lib/cache";
import { goatEnabled, goatFailureMessage, lastGoatFailure, lastGoatRateLimit } from "@/lib/nba-goat";
import { loadLiveDesk, loadLivePower } from "@/lib/nba-live";
import { loadAnalytics } from "@/lib/analytics";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";
import { teamPowerRatings } from "@/lib/nba-power";

export const dynamic = "force-dynamic";

export async function GET() {
  const season = nbaLatestSeason();
  if (!goatEnabled()) {
    const desk = await loadAnalytics("nba");
    return Response.json({
      hasKey: false,
      externalCache: externalCacheMode(),
      seasonUsed: desk.season ?? season,
      activeSeason: desk.season ?? season,
      activeSeasonLabel: nbaSeasonLabel(desk.season ?? season),
      teamsCount: teamPowerRatings().length,
      playersCount: desk.players.length,
      lastError: null,
      lastStatus: null,
      lastPath: null,
      rateLimit: null,
      queue: goatQueueState(),
    });
  }
  const [desk, power] = await Promise.all([
    loadLiveDesk(season, "rs"),
    loadLivePower(season, "rs"),
  ]);
  const failure = lastGoatFailure();
  return Response.json({
    hasKey: true,
    externalCache: externalCacheMode(),
    seasonUsed: desk?.season ?? season,
    activeSeason: desk?.season ?? season,
    activeSeasonLabel: nbaSeasonLabel(desk?.season ?? season),
    teamsCount: power?.teams.length ?? 0,
    playersCount: desk?.players.length ?? 0,
    lastError: goatFailureMessage(failure),
    lastStatus: failure?.status ?? null,
    lastPath: failure?.path ?? null,
    rateLimit: lastGoatRateLimit(),
    queue: goatQueueState(),
  });
}
