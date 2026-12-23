import { ensurePlayerSplits, loadLiveDesk } from "@/lib/nba-live";
import { canonicalNbaPlayerId } from "@/lib/player-id";
import { NBA_DESK_SEASON, parseSeason, parseSplit } from "@/lib/season";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  finishInBackground();
  const url = new URL(request.url);
  const playerId = canonicalNbaPlayerId(url.searchParams.get("player") ?? "");
  if (!playerId) {
    return Response.json({ error: "Unknown player" }, { status: 404, headers: { "cache-control": "no-store" } });
  }
  const season = parseSeason(url.searchParams.get("season"), NBA_DESK_SEASON);
  const split = parseSplit(url.searchParams.get("split"));
  const status = await ensurePlayerSplits(season, split, playerId);
  const desk = await loadLiveDesk(season, split, playerId);
  const player = desk?.players.find((row) => row.id === playerId) ?? null;
  return Response.json({
    splitsStatus: status ?? "unavailable",
    values: player?.values ?? {},
    percentiles: player?.percentiles ?? {},
    positionalPercentiles: player?.positionalPercentiles ?? {},
  }, { headers: { "cache-control": "no-store" } });
}
