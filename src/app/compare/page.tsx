import { Suspense } from "react";
import CompareView from "@/components/CompareView";

export const metadata = {
  title: "Compare players · Pace & Pitch",
  description: "Put two NBA players side by side with percentiles and the gap on every rate.",
};

export default function ComparePage() {
  return (
    <Suspense fallback={<main><p className="muted">Loading compare…</p></main>}>
      <CompareView />
    </Suspense>
  );
}
