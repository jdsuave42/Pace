import mlb from "@/data/mlb.json";
import careers from "@/data/mlb-careers.json";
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
  type HitterRaw,
  type PitcherRaw,
} from "./metrics";
import { keyConfigured } from "./balldontlie";
import { fetchGoatSeasonAverages, goatEnabled } from "./nba-goat";
import {
  sampleCareerSeasons,
  sampleDeskPlayers,
  samplePlayerById,
  sampleSplitPlayers,
} from "./nba-sample-career";
import { MLB_DESK_SEASON, NBA_DESK_SEASON, nbaSeasonLabel, type SeasonSplit } from "./season";
import type { AnalyticsPayload, MlbRole, PlayerRow, Sport } from "./types";

type CareerBook = {
  seasons: number[];
  lines: Record<string, { rs: HitterRaw | PitcherRaw; ps: HitterRaw | PitcherRaw | null }>;
};

const NBA_BOARD_METRICS = [
  { key: "pts36", label: "PTS/36", digits: 1, kind: "num" as const, higherBetter: true, glossaryId: "per-36" },
  { key: "ts", label: "TS%", digits: 1, kind: "pct" as const, higherBetter: true, glossaryId: "ts" },
  { key: "rts", label: "rTS%", digits: 1, kind: "pct" as const, higherBetter: true, glossaryId: "rts", signed: true },
  { key: "ast36", label: "AST/36", digits: 1, kind: "num" as const, higherBetter: true, glossaryId: "per-36" },
  { key: "reb36", label: "REB/36", digits: 1, kind: "num" as const, higherBetter: true, glossaryId: "per-36" },
  { key: "stl36", label: "STL/36", digits: 1, kind: "num" as const, higherBetter: true, glossaryId: "stocks" },
  { key: "blk36", label: "BLK/36", digits: 1, kind: "num" as const, higherBetter: true, glossaryId: "stocks" },
  { key: "tpar", label: "3PR", digits: 1, kind: "pct" as const, higherBetter: true, glossaryId: "three-point-rate" },
];

function nbaPayload(players: PlayerRow[], league: Record<string, number>, season: number, split: SeasonSplit, live: boolean): AnalyticsPayload {
  return {
    sport: "nba",
    mode: live ? "live" : "sample",
    modeLabel: live ? "Live season averages" : "Sample Analytics Dataset",
    note: live
      ? "Season averages loaded from the BALLDONTLIE API. Rate stats are computed by Pace & Pitch."
      : "Sample Analytics Dataset: illustrative figures so every tool works before the BALLDONTLIE GOAT tier is enabled. Not official league statistics.",
    seasonLabel: live ? `${nbaSeasonLabel(season)} NBA season` : `Sample ${nbaSeasonLabel(season)}`,
    season,
    split,
    metrics: NBA_BOARD_METRICS,
    rateMetrics: NBA_RATE_METRICS,
    queryMetrics: NBA_QUERY_METRICS,
    profileMetrics: NBA_PROFILE_METRICS,
    players,
    league,
  };
}

function attachNbaCareer(players: PlayerRow[]): PlayerRow[] {
  const desk = new Map(sampleDeskPlayers().map((player) => [player.id, player]));
  return players.map((player) => {
    const raw = desk.get(player.id);
    return {
      ...player,
      appeared: true,
      seasons: raw ? sampleCareerSeasons(raw) : [NBA_DESK_SEASON],
    };
  });
}

function absentNbaPlayer(id: string, season: number, split: SeasonSplit): PlayerRow | null {
  const raw = samplePlayerById(id);
  if (!raw) return null;
  const seasons = sampleCareerSeasons(raw);
  if (!seasons.includes(season) && split === "rs") return null;
  return {
    id: raw.id,
    name: raw.name,
    team: raw.team,
    teamName: raw.teamName,
    pos: raw.pos,
    values: {},
    percentiles: {},
    positionalPercentiles: {},
    appeared: false,
    seasons,
  };
}

async function loadNbaDesk(season: number, split: SeasonSplit, playerId?: string): Promise<AnalyticsPayload> {
  let live = false;
  let raw = sampleSplitPlayers(season, split);
  if (goatEnabled()) {
    const goat = await fetchGoatSeasonAverages(season, split, "general", "base");
    if (goat) {
      // GOAT rows are mapped here when the tier is enabled. Until a successful
      // season-average response arrives, the sample desk remains the source.
      live = false;
    }
  }
  const built = buildNbaRows(raw, `${season}:${split}`);
  const players = attachNbaCareer(built.players);
  if (playerId && !players.some((player) => player.id === playerId)) {
    const absent = absentNbaPlayer(playerId, season, split);
    if (absent) players.push(absent);
  }
  return nbaPayload(players, built.league, season, split, live);
}

function careerBook(role: MlbRole, id: string): CareerBook | undefined {
  const book = role === "pitchers" ? careers.pitchers : careers.hitters;
  return (book as Record<string, CareerBook>)[id];
}

function mlbSeasons(role: MlbRole, id: string): number[] {
  return careerBook(role, id)?.seasons ?? [MLB_DESK_SEASON];
}

function loadMlbDesk(role: MlbRole, season: number, split: SeasonSplit, playerId?: string): AnalyticsPayload {
  const source = role === "pitchers" ? careers.pitchers : careers.hitters;
  const appearedRaw: Array<HitterRaw | PitcherRaw> = [];
  for (const [id, book] of Object.entries(source as Record<string, CareerBook>)) {
    const line = book.lines[String(season)]?.[split];
    if (line) appearedRaw.push(line);
    void id;
  }
  const built = role === "pitchers"
    ? buildPitcherRows(appearedRaw as PitcherRaw[])
    : buildHitterRows(appearedRaw as HitterRaw[]);
  const players = built.players.map((player) => ({
    ...player,
    appeared: true,
    seasons: mlbSeasons(role, player.id),
  }));
  if (playerId && !players.some((player) => player.id === playerId)) {
    const base = (role === "pitchers" ? mlb.pitchers : mlb.hitters).find((player) => player.id === playerId);
    const book = careerBook(role, playerId);
    if (base && book) {
      players.push({
        id: base.id,
        name: base.name,
        team: base.team,
        teamName: base.teamName,
        pos: base.pos,
        values: {},
        percentiles: {},
        appeared: false,
        seasons: book.seasons,
      });
    }
  }
  const splitLabel = split === "ps" ? "postseason" : "regular season";
  return {
    sport: "mlb",
    role,
    mode: "lahman",
    modeLabel: "Lahman 2025",
    note: mlb.attribution,
    seasonLabel: `${season} MLB ${splitLabel}`,
    season,
    split,
    metrics: role === "pitchers" ? PITCHER_METRICS : HITTER_METRICS,
    rateMetrics: role === "pitchers" ? PITCHER_RATE_METRICS : HITTER_RATE_METRICS,
    queryMetrics: role === "pitchers" ? PITCHER_QUERY_METRICS : HITTER_QUERY_METRICS,
    profileMetrics: role === "pitchers" ? PITCHER_RATE_METRICS : HITTER_RATE_METRICS,
    players,
    league: built.league,
  };
}

export async function loadAnalytics(
  sport: Sport,
  role: MlbRole = "hitters",
  options: { season?: number; split?: SeasonSplit; playerId?: string } = {},
): Promise<AnalyticsPayload> {
  const split = options.split ?? "rs";
  if (sport === "mlb") {
    const season = options.season ?? MLB_DESK_SEASON;
    if (options.season || options.split || options.playerId) return loadMlbDesk(role, season, split, options.playerId);
    if (role === "pitchers") {
      const built = buildPitcherRows(mlb.pitchers);
      return {
        sport,
        role,
        mode: "lahman",
        modeLabel: "Lahman 2025",
        note: mlb.attribution,
        seasonLabel: "2025 MLB season",
        season: MLB_DESK_SEASON,
        split: "rs",
        metrics: PITCHER_METRICS,
        rateMetrics: PITCHER_RATE_METRICS,
        queryMetrics: PITCHER_QUERY_METRICS,
        profileMetrics: PITCHER_RATE_METRICS,
        players: built.players.map((player) => ({ ...player, appeared: true, seasons: mlbSeasons("pitchers", player.id) })),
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
      season: MLB_DESK_SEASON,
      split: "rs",
      metrics: HITTER_METRICS,
      rateMetrics: HITTER_RATE_METRICS,
      queryMetrics: HITTER_QUERY_METRICS,
      profileMetrics: HITTER_RATE_METRICS,
      players: built.players.map((player) => ({ ...player, appeared: true, seasons: mlbSeasons("hitters", player.id) })),
      league: built.league,
    };
  }

  const season = options.season ?? NBA_DESK_SEASON;
  if (options.season || options.split || options.playerId) return loadNbaDesk(season, split, options.playerId);
  return loadNbaDesk(NBA_DESK_SEASON, "rs");
}

export function dataStatus() {
  return {
    keyConfigured: keyConfigured(),
    goatEnabled: goatEnabled(),
  };
}
