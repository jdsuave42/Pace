import { goatEnabled, goatFailureMessage } from "@/lib/nba-goat";
import { loadLivePower } from "@/lib/nba-live";
import { leagueAverage, teamPowerRatings } from "@/lib/nba-power";
import { SHARED_DATA_CACHE } from "@/lib/http";
import { NBA_QUERY_FIRST_SEASON, nbaLatestSeason, nbaSeasonLabel, parseSeason } from "@/lib/season";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  finishInBackground();
  const url = new URL(request.url);
  const latest = nbaLatestSeason();
  const season = Math.min(latest, Math.max(NBA_QUERY_FIRST_SEASON, parseSeason(url.searchParams.get("season"), latest)));
  const live = await loadLivePower(season, "rs");
  if (live?.teams.length) {
    return Response.json({
      ...live,
      season: live.season ?? season,
      seasonLabel: `${nbaSeasonLabel(live.season ?? season)} NBA season`,
      modeLabel: live.modeLabel || `Live ${nbaSeasonLabel(season)}`,
    }, { headers: { "cache-control": SHARED_DATA_CACHE } });
  }
  if (goatEnabled()) {
    return Response.json({
      mode: "live",
      season,
      seasonLabel: `${nbaSeasonLabel(season)} NBA season`,
      modeLabel: `Live ${nbaSeasonLabel(season)} unavailable`,
      note: goatFailureMessage() ?? "Live BALLDONTLIE GOAT team ratings are unavailable right now. Sample ratings are not substituted.",
      teams: [],
      average: leagueAverage([]),
      updatedAt: new Date().toISOString(),
    });
  }
  const teams = teamPowerRatings(season);
  return Response.json({
    mode: "sample",
    season,
    seasonLabel: `Sample ${nbaSeasonLabel(season)}`,
    modeLabel: `Sample ${nbaSeasonLabel(season)} Team Power Ratings`,
    note: "Illustrative team ratings for the NBA hub. Not official league ratings.",
    teams,
    average: leagueAverage(teams),
  });
}
