import { getGames, getTeams } from "./balldontlie";
import { etDateStamp } from "./format";
import { goatEnabled } from "./nba-goat";
import { loadLiveDesk, loadLivePower } from "./nba-live";
import { kickFreshness } from "./nba-refresh";
import { nbaLatestSeason } from "./season";

const FRESHNESS_EVERY_MS = 60 * 1000;
const BOARDS_EVERY_MS = 2 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 5 * 1000;

const warmState = globalThis as unknown as { ppWarmStarted?: boolean; ppWarmBusy?: boolean };

/** Keep the boards every page opens on built ahead of time, so visitors never wait on BALLDONTLIE. */
export async function warmMainBoards(): Promise<void> {
  if (!goatEnabled() || warmState.ppWarmBusy) return;
  warmState.ppWarmBusy = true;
  try {
    const season = nbaLatestSeason();
    await Promise.allSettled([
      getGames(etDateStamp()),
      getTeams(),
      loadLiveDesk(season, "rs"),
      loadLivePower(season, "rs"),
    ]);
  } finally {
    warmState.ppWarmBusy = false;
  }
}

/** Start the server-side schedule once per process. Safe to call more than once. */
export function startWarmLoop(): void {
  // On Vercel the server sleeps between requests, so timers do not run. The /api/sync route,
  // called on a schedule, does this work there instead.
  if (process.env.VERCEL) return;
  if (warmState.ppWarmStarted || !goatEnabled()) return;
  warmState.ppWarmStarted = true;
  const freshness = setInterval(() => kickFreshness(true), FRESHNESS_EVERY_MS);
  const boards = setInterval(() => void warmMainBoards().catch(() => undefined), BOARDS_EVERY_MS);
  const first = setTimeout(() => {
    kickFreshness(true);
    void warmMainBoards().catch(() => undefined);
  }, FIRST_RUN_DELAY_MS);
  // Timers must not keep the process alive on shutdown.
  for (const timer of [freshness, boards, first]) (timer as unknown as { unref?: () => void }).unref?.();
}
