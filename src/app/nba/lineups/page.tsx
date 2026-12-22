import { Suspense } from "react";
import LineupLab from "@/components/LineupLab";

export const metadata = {
  title: "NBA Lineup Data · Pace & Pitch",
  description: "Sample NBA lineup and on/off rates for every club, with regular-season and postseason splits.",
};

export default function NbaLineupsPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening NBA Lineup Data…</p></main>}>
      <LineupLab />
    </Suspense>
  );
}
