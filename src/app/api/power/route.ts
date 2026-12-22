import { leagueAverage, teamPowerRatings } from "@/lib/nba-power";

export const dynamic = "force-dynamic";

export async function GET() {
  const teams = teamPowerRatings();
  return Response.json({
    mode: "sample",
    modeLabel: "Sample Team Power Ratings",
    note: "Illustrative team ratings for the NBA hub. Not official league ratings.",
    teams,
    average: leagueAverage(teams),
  });
}
