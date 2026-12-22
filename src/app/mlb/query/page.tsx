import { Suspense } from "react";
import MlbComingSoon from "@/components/MlbComingSoon";
import QueryLab from "@/components/QueryLab";
import { mlbIsLocked } from "@/lib/launch";

export default function MlbQueryPage() {
  if (mlbIsLocked()) return <MlbComingSoon />;
  return (
    <Suspense fallback={<main><p className="muted">Opening the ballpark Query Lab…</p></main>}>
      <QueryLab sport="mlb" />
    </Suspense>
  );
}
