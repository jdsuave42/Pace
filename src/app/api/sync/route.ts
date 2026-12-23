import { settleBackground } from "@/lib/cache";
import { goatEnabled } from "@/lib/nba-goat";
import { kickFreshness } from "@/lib/nba-refresh";
import { warmMainBoards } from "@/lib/warm";
import { ensureDeskTracking } from "@/lib/nba-live";
import { nbaLatestSeason } from "@/lib/season";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * Scheduled refresh. A timer calls this every few minutes so the boards in the shared cache stay
 * built before visitors arrive. It only refreshes what is stale, and every refresh is shared and
 * paced, so an extra call from anyone else costs nothing extra.
 */
export async function GET() {
  if (!goatEnabled()) {
    return Response.json({ ok: false, reason: "BALLDONTLIE key not configured" }, { headers: { "cache-control": "no-store" } });
  }
  const started = Date.now();
  kickFreshness();
  await warmMainBoards();
  await ensureDeskTracking(nbaLatestSeason(), "rs").catch(() => undefined);
  await settleBackground(100_000);
  return Response.json({ ok: true, ms: Date.now() - started }, { headers: { "cache-control": "no-store" } });
}
