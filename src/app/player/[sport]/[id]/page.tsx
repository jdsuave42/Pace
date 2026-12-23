import { Suspense } from "react";
import { notFound } from "next/navigation";
import MlbComingSoon from "@/components/MlbComingSoon";
import PlayerView from "@/components/PlayerView";
import { mlbIsLocked } from "@/lib/launch";
import { goatEnabled } from "@/lib/nba-goat";
import { livePlayerKnown } from "@/lib/nba-live";
import { canonicalNbaPlayerId } from "@/lib/player-id";
import type { Sport } from "@/lib/types";

export default async function PlayerPage({
  params,
}: {
  params: Promise<{ sport: string; id: string }>;
}) {
  const { sport, id } = await params;
  if (sport === "mlb" && mlbIsLocked()) return <MlbComingSoon />;
  const safe: Sport = sport === "mlb" ? "mlb" : "nba";
  let playerId = id;
  if (safe === "nba") {
    const canonical = canonicalNbaPlayerId(id);
    if (!canonical) notFound();
    playerId = canonical;
    if (goatEnabled() && !(await livePlayerKnown(playerId))) notFound();
  }
  return (
    <Suspense fallback={<main><p className="muted">Opening the scouting ledger…</p></main>}>
      <PlayerView sport={safe} id={playerId} />
    </Suspense>
  );
}
