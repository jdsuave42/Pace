import { settleBackground } from "@/lib/cache";
import { goatEnabled } from "@/lib/nba-goat";
import { kickFreshness } from "@/lib/nba-refresh";
import { warmMainBoards } from "@/lib/warm";
import { ensureDeskTracking } from "@/lib/nba-live";
import { nbaLatestSeason } from "@/lib/season";
import { advanceLeaguePlays, loadLineups, parseLineupQuery } from "@/lib/nba-lineups";
import { NBA_TEAMS } from "@/lib/nba-teams";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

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
  const season = nbaLatestSeason();
  // Three teams' lineup boards per run, so all 30 stay built across ten runs.
  const slot = Math.floor(Date.now() / 600_000) % 10;
  const teams = NBA_TEAMS.slice(slot * 3, slot * 3 + 3).map((team) => team.abbr);
  await Promise.allSettled([
    ensureDeskTracking(season, "rs"),
    ...teams.map((team) => loadLineups(parseLineupQuery(new URLSearchParams({ team })))),
  ]);
  await advanceLeaguePlays(season, "rs", 90_000).catch(() => undefined);
  await settleBackground(100_000);
  return Response.json({ ok: true, ms: Date.now() - started }, { headers: { "cache-control": "no-store" } });
}
