import { loadAnalytics } from "@/lib/analytics";
import { mlbIsLocked } from "@/lib/launch";
import { parseSeason, parseSplit, MLB_DESK_SEASON, NBA_DESK_SEASON } from "@/lib/season";
import type { MlbRole, Sport } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sport = url.searchParams.get("sport") === "mlb" ? "mlb" : "nba";
  if (sport === "mlb" && mlbIsLocked()) {
    return Response.json(
      { locked: true, sport: "mlb", message: "The MLB desk is locked and coming soon." },
      { status: 423, headers: { "cache-control": "no-store" } },
    );
  }
  const role: MlbRole = url.searchParams.get("role") === "pitchers" ? "pitchers" : "hitters";
  const fallback = sport === "mlb" ? MLB_DESK_SEASON : NBA_DESK_SEASON;
  const seasonParam = url.searchParams.get("season");
  const splitParam = url.searchParams.get("split");
  const playerId = url.searchParams.get("player") ?? undefined;
  const payload = await loadAnalytics(sport as Sport, role, {
    season: seasonParam ? parseSeason(seasonParam, fallback) : undefined,
    split: splitParam ? parseSplit(splitParam) : undefined,
    playerId,
  });
  return Response.json(payload, {
    headers: { "cache-control": "private, max-age=30" },
  });
}
