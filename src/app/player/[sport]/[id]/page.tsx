import { Suspense } from "react";
import { notFound } from "next/navigation";
import MlbComingSoon from "@/components/MlbComingSoon";
import PlayerView from "@/components/PlayerView";
import { loadAnalytics } from "@/lib/analytics";
import { cacheHydrate, cachePeek } from "@/lib/cache";
import { mlbIsLocked } from "@/lib/launch";
import { goatEnabled } from "@/lib/nba-goat";
import { parseLivePlayerId } from "@/lib/nba-goat-map";
import { canonicalNbaPlayerId } from "@/lib/player-id";
import type { AnalyticsPayload } from "@/lib/types";
import { NBA_DESK_SEASON, parseSeason, parseSplit } from "@/lib/season";
import type { Sport } from "@/lib/types";

export default async function PlayerPage({
  params,
  searchParams,
}: {
  params: Promise<{ sport: string; id: string }>;
  searchParams: Promise<{ season?: string; split?: string }>;
}) {
  const { sport, id } = await params;
  if (sport === "mlb" && mlbIsLocked()) return <MlbComingSoon />;
  const safe: Sport = sport === "mlb" ? "mlb" : "nba";
  let playerId = id;
  if (safe === "nba") {
    const canonical = canonicalNbaPlayerId(id);
    if (!canonical) notFound();
    playerId = canonical;
    const query = await searchParams;
    const season = parseSeason(query.season, NBA_DESK_SEASON);
    const split = parseSplit(query.split);
    if (goatEnabled()) {
      const numeric = parseLivePlayerId(playerId);
      await cacheHydrate("live:active");
      await cacheHydrate(`desk:${season}:${split}`);
      const active = cachePeek<Array<[number, unknown]>>("live:active");
      const desk = cachePeek<AnalyticsPayload>(`desk:${season}:${split}`);
      const known = Boolean(
        (numeric && active?.some(([id]) => id === numeric))
        || desk?.players.some((player) => player.id === playerId),
      );
      if ((active?.length || desk?.players.length) && !known) notFound();
    }
    try {
      const payload = await loadAnalytics("nba", "hitters", { season, split, playerId });
      if (!payload.players.some((player) => player.id === playerId)) notFound();
    } catch {
      notFound();
    }
  }
  return (
    <Suspense fallback={<main><p className="muted">Opening the scouting ledger…</p></main>}>
      <PlayerView sport={safe} id={playerId} />
    </Suspense>
  );
}
