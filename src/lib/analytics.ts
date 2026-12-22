import mlb from "@/data/mlb.json";
import {
  buildHitterRows,
  buildNbaRows,
  buildPitcherRows,
  HITTER_METRICS,
  HITTER_QUERY_METRICS,
  HITTER_RATE_METRICS,
  NBA_PROFILE_METRICS,
  NBA_QUERY_METRICS,
  NBA_RATE_METRICS,
  PITCHER_METRICS,
  PITCHER_QUERY_METRICS,
  PITCHER_RATE_METRICS,
} from "./metrics";
import { currentNbaSeason, getSeasonAverages, keyConfigured, samplePlayers } from "./balldontlie";
import type { AnalyticsPayload, MlbRole, Sport } from "./types";

export async function loadAnalytics(sport: Sport, role: MlbRole = "hitters"): Promise<AnalyticsPayload> {
  if (sport === "mlb") {
    if (role === "pitchers") {
      const built = buildPitcherRows(mlb.pitchers);
      return {
        sport,
        role,
        mode: "lahman",
        modeLabel: "Lahman 2025",
        note: mlb.attribution,
        seasonLabel: "2025 MLB season",
        metrics: PITCHER_METRICS,
        rateMetrics: PITCHER_RATE_METRICS,
        queryMetrics: PITCHER_QUERY_METRICS,
        profileMetrics: PITCHER_RATE_METRICS,
        players: built.players,
        league: built.league,
      };
    }
    const built = buildHitterRows(mlb.hitters);
    return {
      sport,
      role: "hitters",
      mode: "lahman",
      modeLabel: "Lahman 2025",
      note: mlb.attribution,
      seasonLabel: "2025 MLB season",
      metrics: HITTER_METRICS,
      rateMetrics: HITTER_RATE_METRICS,
      queryMetrics: HITTER_QUERY_METRICS,
      profileMetrics: HITTER_RATE_METRICS,
      players: built.players,
      league: built.league,
    };
  }

  const season = currentNbaSeason();
  const live = await getSeasonAverages(season);
  const raw = live.live ? live.players : samplePlayers();
  const built = buildNbaRows(raw);
  return {
    sport: "nba",
    mode: live.live ? "live" : "sample",
    modeLabel: live.live ? "Live season averages" : "Sample Analytics Dataset",
    note: live.live
      ? "Season averages loaded from the BALLDONTLIE API. Rate stats are computed by Pace & Pitch."
      : "Sample Analytics Dataset: illustrative figures so every tool works before a paid season-averages key is available. Not official league statistics.",
    seasonLabel: live.live ? `${season}–${String(season + 1).slice(2)} NBA season` : "Sample NBA statistics",
    metrics: [
      { key: "pts36", label: "PTS/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
      { key: "ts", label: "TS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "ts" },
      { key: "rts", label: "rTS%", digits: 1, kind: "pct", higherBetter: true, glossaryId: "rts", signed: true },
      { key: "ast36", label: "AST/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
      { key: "reb36", label: "REB/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "per-36" },
      { key: "stl36", label: "STL/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "stocks" },
      { key: "blk36", label: "BLK/36", digits: 1, kind: "num", higherBetter: true, glossaryId: "stocks" },
      { key: "tpar", label: "3PR", digits: 1, kind: "pct", higherBetter: true, glossaryId: "three-point-rate" },
    ],
    rateMetrics: NBA_RATE_METRICS,
    queryMetrics: NBA_QUERY_METRICS,
    profileMetrics: NBA_PROFILE_METRICS,
    players: built.players,
    league: built.league,
  };
}

export function dataStatus() {
  return {
    keyConfigured: keyConfigured(),
  };
}
