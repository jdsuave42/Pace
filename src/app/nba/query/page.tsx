import { Suspense } from "react";
import QueryLab from "@/components/QueryLab";

export default function NbaQueryPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening the hardwood Query Lab…</p></main>}>
      <QueryLab sport="nba" />
    </Suspense>
  );
}
