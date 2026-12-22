import { Suspense } from "react";
import PlayerView from "@/components/PlayerView";
import type { Sport } from "@/lib/types";

export default async function PlayerPage({ params }: { params: Promise<{ sport: string; id: string }> }) {
  const { sport, id } = await params;
  const safe: Sport = sport === "mlb" ? "mlb" : "nba";
  return (
    <Suspense fallback={<main><p className="muted">Opening the scouting ledger…</p></main>}>
      <PlayerView sport={safe} id={id} />
    </Suspense>
  );
}
