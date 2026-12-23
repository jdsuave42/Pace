import { loadAnalytics, loadNbaQueryDesk } from "@/lib/analytics";
import { mlbIsLocked } from "@/lib/launch";
import { parseSeason, parseSplit, MLB_DESK_SEASON, NBA_DESK_SEASON, nbaLatestSeason } from "@/lib/season";
import { goatEnabled } from "@/lib/nba-goat";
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
  const fallback = sport === "mlb" ? MLB_DESK_SEASON : goatEnabled() ? nbaLatestSeason() : NBA_DESK_SEASON;
  const seasonParam = url.searchParams.get("season");
  const splitParam = url.searchParams.get("split");
  const playerId = url.searchParams.get("player") ?? undefined;
  const fromParam = url.searchParams.get("from");
  const toParam = url.searchParams.get("to");
  if (sport === "nba" && !playerId && (fromParam || toParam)) {
    const split = splitParam ? parseSplit(splitParam) : "rs";
    const from = parseSeason(fromParam ?? seasonParam, fallback);
    const to = parseSeason(toParam ?? seasonParam, fallback);
    const payload = await loadNbaQueryDesk(from, to, split, url.searchParams.get("warm") === "1");
    return Response.json(payload, {
      headers: { "cache-control": "private, max-age=30" },
    });
  }
  const payload = await loadAnalytics(sport as Sport, role, {
    season: seasonParam ? parseSeason(seasonParam, fallback) : undefined,
    split: splitParam ? parseSplit(splitParam) : undefined,
    playerId,
  });
  if (playerId && !payload.players.some((player) => player.id === playerId)) {
    return Response.json(
      { error: "Unknown player", players: [] },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }
  return Response.json(payload, {
    headers: { "cache-control": "private, max-age=30" },
  });
}
