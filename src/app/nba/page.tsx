import { Suspense } from "react";
import StatsBoard from "@/components/StatsBoard";

export const metadata = {
  title: "NBA Dashboard · Pace & Pitch",
  description: "NBA Dashboard rate and efficiency leaderboard.",
};

export default function NbaDashboardPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening the NBA Dashboard…</p></main>}>
      <StatsBoard />
    </Suspense>
  );
}
