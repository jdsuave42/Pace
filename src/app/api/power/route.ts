import { goatEnabled, goatFailureMessage } from "@/lib/nba-goat";
import { loadLivePower } from "@/lib/nba-live";
import { leagueAverage, teamPowerRatings } from "@/lib/nba-power";
import { nbaLatestSeason, nbaSeasonLabel } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function GET() {
  const season = nbaLatestSeason();
  const live = await loadLivePower(season, "rs");
  if (live?.teams.length) {
    return Response.json({
      ...live,
      modeLabel: live.modeLabel || `Live ${nbaSeasonLabel(season)}`,
    });
  }
  if (goatEnabled()) {
    return Response.json({
      mode: "live",
      modeLabel: `Live ${nbaSeasonLabel(season)} unavailable`,
      note: goatFailureMessage() ?? "Live BALLDONTLIE GOAT team ratings are unavailable right now. Sample ratings are not substituted.",
      teams: [],
      average: leagueAverage([]),
      updatedAt: new Date().toISOString(),
    });
  }
  const teams = teamPowerRatings();
  return Response.json({
    mode: "sample",
    modeLabel: "Sample Team Power Ratings",
    note: "Illustrative team ratings for the NBA hub. Not official league ratings.",
    teams,
    average: leagueAverage(teams),
  });
}
