import { Suspense } from "react";
import CompareView from "@/components/CompareView";

export default function ComparePage() {
  return (
    <Suspense fallback={<main><p className="muted">Loading compare…</p></main>}>
      <CompareView />
    </Suspense>
  );
}
