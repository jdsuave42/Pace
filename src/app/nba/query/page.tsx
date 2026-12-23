import { Suspense } from "react";
import QueryLab from "@/components/QueryLab";

export const metadata = {
  title: "NBA Query Lab · Pace & Pitch",
  description: "Filter NBA player-seasons by stacked stat rules and share the result.",
};

export default function NbaQueryPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening the hardwood Query Lab…</p></main>}>
      <QueryLab sport="nba" />
    </Suspense>
  );
}
