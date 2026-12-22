import { Suspense } from "react";
import QueryLab from "@/components/QueryLab";

export default function MlbQueryPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening the ballpark Query Lab…</p></main>}>
      <QueryLab sport="mlb" />
    </Suspense>
  );
}
