import { loadLivePower } from "@/lib/nba-live";
import { leagueAverage, teamPowerRatings } from "@/lib/nba-power";
import { NBA_DESK_SEASON, nbaSeasonLabel } from "@/lib/season";

export const dynamic = "force-dynamic";

export async function GET() {
  const live = await loadLivePower(NBA_DESK_SEASON, "rs");
  if (live) {
    return Response.json({
      ...live,
      modeLabel: `Live ${nbaSeasonLabel(NBA_DESK_SEASON)}`,
    });
  }
  if (process.env.BALLDONTLIE_API_KEY?.trim()) {
    return Response.json({
      mode: "live",
      modeLabel: `Live ${nbaSeasonLabel(NBA_DESK_SEASON)} unavailable`,
      note: "Live BALLDONTLIE GOAT team ratings are unavailable right now. Sample ratings are not substituted.",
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
