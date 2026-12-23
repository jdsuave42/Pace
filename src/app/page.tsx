import { Suspense } from "react";
import TodayHub from "@/components/TodayHub";

export const metadata = {
  title: "Today · Pace & Pitch",
  description: "A casual NBA hub with the recent slate, standout rates, and team power ratings. The MLB desk is coming soon.",
};

export default function HomePage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening the hardwood desk…</p></main>}>
      <TodayHub />
    </Suspense>
  );
}
