import { cacheHydrate, cachePeek } from "@/lib/cache";
import { defensePoolReady, ensurePlayerSplits, loadLiveDesk, PLAYTYPE_VERSION } from "@/lib/nba-live";
import type { AnalyticsPayload } from "@/lib/types";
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
  await cacheHydrate(`desk:${season}:${split}`);
  const board = cachePeek<AnalyticsPayload>(`desk:${season}:${split}`);
  const cached = board?.players.find((row) => row.id === playerId);
  if (cached && defensePoolReady(board) && cached.values.dfga36 != null && cached.values.ptv === PLAYTYPE_VERSION) {
    return Response.json({
      splitsStatus: "ready",
      values: cached.values,
      percentiles: cached.percentiles,
      positionalPercentiles: cached.positionalPercentiles ?? {},
    }, { headers: { "cache-control": "no-store" } });
  }
  const status = await Promise.race([
    ensurePlayerSplits(season, split, playerId),
    new Promise<"warming">((resolve) => setTimeout(() => resolve("warming"), 7000)),
  ]);
  const desk = await loadLiveDesk(season, split, playerId);
  const player = desk?.players.find((row) => row.id === playerId) ?? null;
  return Response.json({
    splitsStatus: status ?? "unavailable",
    values: player?.values ?? {},
    percentiles: player?.percentiles ?? {},
    positionalPercentiles: player?.positionalPercentiles ?? {},
  }, { headers: { "cache-control": "no-store" } });
}
