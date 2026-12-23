import { Suspense } from "react";
import TodayHub from "@/components/TodayHub";

export const metadata = {
  title: "Today · Pace & Pitch",
  description: "Tonight’s NBA slate, standout rates, and team power ratings from the Pace & Pitch analytics desk.",
};

export default function HomePage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening the hardwood desk…</p></main>}>
      <TodayHub />
    </Suspense>
  );
}
