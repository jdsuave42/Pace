import sample from "@/data/nba-sample.json";
import { cacheHydrate, cachePeek, cacheSetAndWait, TTL } from "./cache";
import { fetchGoatTeamGames, goatEnabled } from "./nba-goat";
import { isFinalGame } from "./nba-goat-map";
import { loadLiveLineupPool, type LiveStint } from "./nba-live";
import {
  collectParsed,
  engineCoverage,
  hydrateParsedGames,
  advancePlayWarm,
  kickLeaguePlayWarm,
  kickPlayWarm,
  readSettledGame,
  parsedGameUsable,
  luckAdjust,
  orientSegment,
  ratesFromBox,
  type ParsedGame,
  type PlayEngineStatus,
} from "./nba-play-engine";
import {
  liveTurnoversAreExposed,
  missSplitIsExposed,
  offensiveFoulsAreExposed,
  passTurnoversAreExposed,
} from "./nba-plays";
import { LEAGUE_FT, LEAGUE_THREE, NBA_PLAYS_FIRST_SEASON } from "./nba-plays";
import { ridgeRapm } from "./nba-rapm";
import { cachedUpdatedAt } from "./nba-refresh";
import { lineupRoster, type LineupPlayer } from "./nba-lineup-rosters";
import { sampleTeamMadePlayoffs } from "./nba-sample-career";
import { NBA_TEAMS } from "./nba-teams";
import { NBA_DESK_SEASON, NBA_LINEUP_FIRST_SEASON, nbaSeasonLabel, nbaSeasonYears, type SeasonSplit } from "./season";

export type LineupSide = "on" | "off" | "any";
export type GarbageFilter = "exclude" | "all" | "only";
export type LeverageFilter = "all" | "low" | "medium" | "high" | "clutch";
export type OpponentFilter = "all" | "top" | "middle" | "bottom";
export type LocationFilter = "all" | "home" | "away";

export type LineupQuery = {
  team: string;
  from: number;
  to: number;
  split: SeasonSplit;
  players: string[];
  on: string[];
  off: string[];
  garbage: GarbageFilter;
  leverage: LeverageFilter;
  opponent: OpponentFilter;
  location: LocationFilter;
  minPoss: number;
  minMin: number;
  luck: number;
  wowy: string;
  size: number;
  order: "best" | "worst";
};

export type LineupRates = {
  poss: number;
  min: number;
  net: number;
  off: number;
  def: number;
  pace: number;
  ts: number;
  efg: number;
  netSwing: number;
  oEfg: number;
  dEfg: number;
  oTov: number;
  dTov: number;
  oOreb: number;
  dOreb: number;
  oFtr: number;
  dFtr: number;
  rimFreq: number;
  rimFg: number;
  midFreq: number;
  midFg: number;
  c3Freq: number;
  c3Fg: number;
  ab3Freq: number;
  ab3Fg: number;
  oppRimFreq: number;
  oppRimFg: number;
  oppMidFreq: number;
  oppMidFg: number;
  oppC3Freq: number;
  oppC3Fg: number;
  oppAb3Freq: number;
  oppAb3Fg: number;
  passTov: number;
  sTov: number;
  ofd: number;
  ownMiss: number;
  teamMiss: number;
};

export type LineupCombo = {
  id: string;
  label: string;
  on: string[];
  off: string[];
  rates: LineupRates | null;
};

export type TeammateSupport = {
  id: string;
  name: string;
  timePct: number;
  support: number;
};

export type TopLineup = {
  size: number;
  names: string[];
  rates: LineupRates;
  smallSample: boolean;
};

export type WowyRead = {
  id: string;
  name: string;
  on: LineupRates | null;
  off: LineupRates | null;
};

export type LineupPayload = {
  mode: "sample" | "live";
  modeLabel: string;
  note: string;
  team: string;
  teamName: string;
  from: number;
  to: number;
  split: SeasonSplit;
  empty: boolean;
  emptyReason: string;
  roster: LineupPlayer[];
  seasons: number[];
  summary: LineupRates | null;
  takeaway: string;
  combos: LineupCombo[];
  teammates: TeammateSupport[];
  topLineups: TopLineup[];
  wowy: WowyRead | null;
  goatLineups: "unused" | "ready";
  updatedAt?: string;
  playEngine?: PlayEngineStatus;
  sixFactors?: SixFactorRead | null;
  rapm?: RapmBoard | null;
};

export type SixFactorChannel = {
  id: "oTs" | "oTov" | "oReb" | "dTs" | "dTov" | "dReb";
  on: number;
  off: number;
  gap: number;
};

export type SixFactorRead = {
  id: string;
  name: string;
  channels: SixFactorChannel[];
};

export type RapmBoard = {
  opponentAdjusted: boolean;
  lambda: number;
  rows: Array<{ id: string; name: string; rapm: number; poss: number }>;
};

type Stint = {
  players: string[];
  poss: number;
  min: number;
  pts: number;
  oppPts: number;
  fgm: number;
  fga: number;
  fg3m: number;
  fg3a: number;
  ftm: number;
  fta: number;
  tov: number;
  oreb: number;
  dreb: number;
  oppFgm: number;
  oppFga: number;
  oppFg3m: number;
  oppFg3a: number;
  oppFtm: number;
  oppFta: number;
  oppTov: number;
  oppOreb: number;
  oppDreb: number;
  rimA: number;
  rimM: number;
  midA: number;
  midM: number;
  c3A: number;
  c3M: number;
  ab3A: number;
  ab3M: number;
  oppRimA: number;
  oppRimM: number;
  oppMidA: number;
  oppMidM: number;
  oppC3A: number;
  oppC3M: number;
  oppAb3A: number;
  oppAb3M: number;
  garbage: boolean;
  leverage: Exclude<LeverageFilter, "all">;
  opponent: Exclude<OpponentFilter, "all">;
  home: boolean;
};

const stintCache = new Map<string, Stint[]>();

function hash(text: string): number {
  let value = 2166136261;
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 16777619);
  return value >>> 0;
}

function unit(seed: string): number {
  return (hash(seed) % 10000) / 10000;
}

function teamName(abbr: string): string {
  return sample.teams.find((team) => team.abbr === abbr)?.fullName ?? abbr;
}

function clampSeason(value: number): number {
  if (!Number.isInteger(value)) return NBA_DESK_SEASON;
  return Math.min(NBA_DESK_SEASON, Math.max(NBA_LINEUP_FIRST_SEASON, value));
}

function pickFive(roster: LineupPlayer[], seed: string): string[] {
  const ranked = roster
    .map((player, index) => ({
      id: player.id,
      score: unit(`${seed}:${player.id}`) + (index < 2 ? 0.35 : index < 5 ? 0.15 : 0),
    }))
    .sort((a, b) => b.score - a.score);
  return ranked.slice(0, 5).map((row) => row.id);
}

function buildStints(team: string, season: number, split: SeasonSplit): Stint[] {
  const key = `${team}:${season}:${split}`;
  const cached = stintCache.get(key);
  if (cached) return cached;
  const roster = lineupRoster(team, [season]);
  if (roster.length < 5) {
    stintCache.set(key, []);
    return [];
  }
  const count = split === "ps" ? 18 : 42;
  const stints: Stint[] = [];
  for (let i = 0; i < count; i += 1) {
    const seed = `${key}:${i}`;
    const players = pickFive(roster, seed);
    const starBoost = players.filter((id) => roster.findIndex((player) => player.id === id) < 2).length;
    const poss = 16 + (hash(`${seed}:poss`) % 22);
    const pace = 96 + (hash(`${seed}:pace`) % 9) + (split === "ps" ? -1.5 : 0);
    const min = Math.round((poss * 48) / pace * 10) / 10;
    const fga = Math.max(8, Math.round(poss * (0.84 + unit(`${seed}:fga`) * 0.08)));
    const fg3a = Math.max(2, Math.round(fga * (0.34 + unit(`${seed}:3`) * 0.12)));
    const fg3m = Math.min(fg3a, Math.round(fg3a * (0.33 + starBoost * 0.01 + unit(`${seed}:3m`) * 0.08)));
    const twoA = Math.max(1, fga - fg3a);
    const twoM = Math.min(twoA, Math.round(twoA * (0.5 + starBoost * 0.015 + unit(`${seed}:2m`) * 0.1)));
    const fgm = twoM + fg3m;
    const fta = Math.max(1, Math.round(poss * (0.18 + unit(`${seed}:fta`) * 0.1)));
    const ftm = Math.min(fta, Math.round(fta * (0.74 + unit(`${seed}:ftm`) * 0.1)));
    const pts = 2 * twoM + 3 * fg3m + ftm;
    const oppFga = Math.max(8, Math.round(poss * (0.83 + unit(`${seed}:ofga`) * 0.08)));
    const oppFg3a = Math.max(2, Math.round(oppFga * (0.35 + unit(`${seed}:o3`) * 0.12)));
    const oppFg3m = Math.min(oppFg3a, Math.round(oppFg3a * (0.32 + unit(`${seed}:o3m`) * 0.12)));
    const oppTwoA = Math.max(1, oppFga - oppFg3a);
    const oppTwoM = Math.min(oppTwoA, Math.round(oppTwoA * (0.49 + unit(`${seed}:o2m`) * 0.1)));
    const oppFtm = Math.max(1, Math.round(poss * 0.16));
    const oppPts = 2 * oppTwoM + 3 * oppFg3m + oppFtm;
    const zones = splitShots(fga, fgm, fg3a, fg3m, seed);
    const oppZones = splitShots(oppFga, oppTwoM + oppFg3m, oppFg3a, oppFg3m, `${seed}:opp`);
    const leverageRoll = hash(`${seed}:lev`) % 10;
    const oppRoll = hash(`${seed}:opp`) % 3;
    stints.push({
      players,
      poss,
      min,
      pts,
      oppPts,
      fgm,
      fga,
      fg3m,
      fg3a,
      ftm,
      fta,
      tov: Math.max(1, Math.round(poss * (0.11 + unit(`${seed}:tov`) * 0.05))),
      oreb: Math.max(1, Math.round(poss * (0.22 + unit(`${seed}:orb`) * 0.08))),
      dreb: Math.max(2, Math.round(poss * (0.68 + unit(`${seed}:drb`) * 0.08))),
      oppFgm: oppTwoM + oppFg3m,
      oppFga,
      oppFg3m,
      oppFg3a,
      oppFtm,
      oppFta: Math.max(oppFtm, Math.round(poss * 0.22)),
      oppTov: Math.max(1, Math.round(poss * (0.11 + unit(`${seed}:otov`) * 0.04))),
      oppOreb: Math.max(1, Math.round(poss * 0.24)),
      oppDreb: Math.max(2, Math.round(poss * 0.7)),
      ...zones,
      oppRimA: oppZones.rimA,
      oppRimM: oppZones.rimM,
      oppMidA: oppZones.midA,
      oppMidM: oppZones.midM,
      oppC3A: oppZones.c3A,
      oppC3M: oppZones.c3M,
      oppAb3A: oppZones.ab3A,
      oppAb3M: oppZones.ab3M,
      garbage: hash(`${seed}:g`) % 9 === 0,
      leverage: leverageRoll < 3 ? "low" : leverageRoll < 6 ? "medium" : leverageRoll < 8 ? "high" : "clutch",
      opponent: oppRoll === 0 ? "top" : oppRoll === 1 ? "middle" : "bottom",
      home: hash(`${seed}:home`) % 2 === 0,
    });
  }
  stintCache.set(key, stints);
  return stints;
}

function splitShots(fga: number, fgm: number, fg3a: number, fg3m: number, seed: string) {
  const c3A = Math.max(1, Math.round(fg3a * (0.28 + unit(`${seed}:c3`) * 0.1)));
  const ab3A = Math.max(1, fg3a - c3A);
  const c3M = Math.min(c3A, Math.round(fg3m * (c3A / Math.max(1, fg3a))));
  const ab3M = Math.min(ab3A, Math.max(0, fg3m - c3M));
  const twoA = Math.max(1, fga - fg3a);
  const rimA = Math.max(1, Math.round(twoA * (0.58 + unit(`${seed}:rim`) * 0.1)));
  const midA = Math.max(1, twoA - rimA);
  const twoM = Math.max(0, fgm - fg3m);
  const rimM = Math.min(rimA, Math.round(twoM * 0.68));
  const midM = Math.min(midA, Math.max(0, twoM - rimM));
  return { rimA, rimM, midA, midM, c3A, c3M, ab3A, ab3M };
}

function matchesSituation(stint: Stint, query: LineupQuery): boolean {
  if (query.garbage === "exclude" && stint.garbage) return false;
  if (query.garbage === "only" && !stint.garbage) return false;
  if (query.leverage !== "all" && stint.leverage !== query.leverage) return false;
  if (query.opponent !== "all" && stint.opponent !== query.opponent) return false;
  if (query.location === "home" && !stint.home) return false;
  if (query.location === "away" && stint.home) return false;
  return true;
}

function matchesCombo(stint: Stint, on: string[], off: string[]): boolean {
  return on.every((id) => stint.players.includes(id)) && off.every((id) => !stint.players.includes(id));
}

function pct(makes: number, attempts: number): number {
  return attempts > 0 ? (makes / attempts) * 100 : 0;
}

function aggregate(stints: Stint[], luck: number, teamNet: number): LineupRates | null {
  if (!stints.length) return null;
  const sum = stints.reduce(
    (acc, stint) => {
      const blend = Math.min(1, Math.max(0, luck / 100));
      const expectedThree = stint.oppFg3a * LEAGUE_THREE;
      const expectedFt = stint.oppFta * LEAGUE_FT;
      const adjThree = stint.oppFg3m * (1 - blend) + expectedThree * blend;
      const adjFt = stint.oppFtm * (1 - blend) + expectedFt * blend;
      const adjOppPts = stint.oppPts - 3 * stint.oppFg3m - stint.oppFtm + 3 * adjThree + adjFt;
      acc.poss += stint.poss;
      acc.min += stint.min;
      acc.pts += stint.pts;
      acc.oppPts += adjOppPts;
      acc.fgm += stint.fgm;
      acc.fga += stint.fga;
      acc.fg3m += stint.fg3m;
      acc.fta += stint.fta;
      acc.ftm += stint.ftm;
      acc.tov += stint.tov;
      acc.oreb += stint.oreb;
      acc.dreb += stint.dreb;
      acc.oppFgm += stint.oppFgm - stint.oppFg3m + adjThree;
      acc.oppFga += stint.oppFga;
      acc.oppFg3m += adjThree;
      acc.oppFta += stint.oppFta;
      acc.oppTov += stint.oppTov;
      acc.oppOreb += stint.oppOreb;
      acc.oppDreb += stint.oppDreb;
      acc.rimA += stint.rimA;
      acc.rimM += stint.rimM;
      acc.midA += stint.midA;
      acc.midM += stint.midM;
      acc.c3A += stint.c3A;
      acc.c3M += stint.c3M;
      acc.ab3A += stint.ab3A;
      acc.ab3M += stint.ab3M;
      acc.oppRimA += stint.oppRimA;
      acc.oppRimM += stint.oppRimM;
      acc.oppMidA += stint.oppMidA;
      acc.oppMidM += stint.oppMidM;
      acc.oppC3A += stint.oppC3A;
      acc.oppC3M += stint.oppC3M;
      acc.oppAb3A += stint.oppAb3A;
      acc.oppAb3M += stint.oppAb3M;
      return acc;
    },
    {
      poss: 0, min: 0, pts: 0, oppPts: 0, fgm: 0, fga: 0, fg3m: 0, fta: 0, ftm: 0, tov: 0, oreb: 0, dreb: 0,
      oppFgm: 0, oppFga: 0, oppFg3m: 0, oppFta: 0, oppTov: 0, oppOreb: 0, oppDreb: 0,
      rimA: 0, rimM: 0, midA: 0, midM: 0, c3A: 0, c3M: 0, ab3A: 0, ab3M: 0,
      oppRimA: 0, oppRimM: 0, oppMidA: 0, oppMidM: 0, oppC3A: 0, oppC3M: 0, oppAb3A: 0, oppAb3M: 0,
    },
  );
  const off = (100 * sum.pts) / sum.poss;
  const def = (100 * sum.oppPts) / sum.poss;
  const net = off - def;
  return {
    poss: Math.round(sum.poss),
    min: Math.round(sum.min * 10) / 10,
    net: round1(net),
    off: round1(off),
    def: round1(def),
    pace: round1((48 * sum.poss) / sum.min),
    ts: round1(pct(sum.pts, 2 * (sum.fga + 0.44 * sum.fta))),
    efg: round1(pct(sum.fgm + 0.5 * sum.fg3m, sum.fga)),
    netSwing: round1(net - teamNet),
    oEfg: round1(pct(sum.fgm + 0.5 * sum.fg3m, sum.fga)),
    dEfg: round1(pct(sum.oppFgm + 0.5 * sum.oppFg3m, sum.oppFga)),
    oTov: round1(pct(sum.tov, sum.fga + 0.44 * sum.fta + sum.tov)),
    dTov: round1(pct(sum.oppTov, sum.oppFga + 0.44 * sum.oppFta + sum.oppTov)),
    oOreb: round1(pct(sum.oreb, sum.oreb + sum.oppDreb)),
    dOreb: round1(pct(sum.oppOreb, sum.oppOreb + sum.dreb)),
    oFtr: round1(pct(sum.fta, sum.fga)),
    dFtr: round1(pct(sum.oppFta, sum.oppFga)),
    rimFreq: round1(pct(sum.rimA, sum.fga)),
    rimFg: round1(pct(sum.rimM, sum.rimA)),
    midFreq: round1(pct(sum.midA, sum.fga)),
    midFg: round1(pct(sum.midM, sum.midA)),
    c3Freq: round1(pct(sum.c3A, sum.fga)),
    c3Fg: round1(pct(sum.c3M, sum.c3A)),
    ab3Freq: round1(pct(sum.ab3A, sum.fga)),
    ab3Fg: round1(pct(sum.ab3M, sum.ab3A)),
    oppRimFreq: round1(pct(sum.oppRimA, sum.oppFga)),
    oppRimFg: round1(pct(sum.oppRimM, sum.oppRimA)),
    oppMidFreq: round1(pct(sum.oppMidA, sum.oppFga)),
    oppMidFg: round1(pct(sum.oppMidM, sum.oppMidA)),
    oppC3Freq: round1(pct(sum.oppC3A, sum.oppFga)),
    oppC3Fg: round1(pct(sum.oppC3M, sum.oppC3A)),
    oppAb3Freq: round1(pct(sum.oppAb3A, sum.oppFga)),
    oppAb3Fg: round1(pct(sum.oppAb3M, sum.oppAb3A)),
    passTov: Number.NaN,
    sTov: Number.NaN,
    ofd: Number.NaN,
    ownMiss: Number.NaN,
    teamMiss: Number.NaN,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function comboMasks(count: number): Array<Array<"on" | "off">> {
  if (count <= 0) return [];
  if (count <= 3) {
    const rows: Array<Array<"on" | "off">> = [];
    const total = 2 ** count;
    for (let mask = total - 1; mask >= 0; mask -= 1) {
      rows.push(Array.from({ length: count }, (_, index) => ((mask >> (count - 1 - index)) & 1 ? "on" : "off")));
    }
    return rows;
  }
  const allOn = Array.from({ length: count }, () => "on" as const);
  const oneOff = Array.from({ length: count }, (_, index) => allOn.map((side, slot) => (slot === index ? "off" : "on")));
  const allOff = Array.from({ length: count }, () => "off" as const);
  return [allOn, ...oneOff, allOff];
}

function labelFor(players: LineupPlayer[], on: string[], off: string[]): string {
  const name = (id: string) => players.find((player) => player.id === id)?.name ?? id;
  const onNames = on.map(name);
  const offNames = off.map(name);
  if (!onNames.length && !offNames.length) return "Club overall";
  const parts = [];
  if (onNames.length) parts.push(`${onNames.join(" + ")} on`);
  if (offNames.length) parts.push(`${offNames.join(" + ")} off`);
  return parts.join(" · ");
}

function takeaway(team: string, rates: LineupRates | null, on: string[], off: string[], roster: LineupPlayer[], split: SeasonSplit, from: number, to: number): string {
  if (!rates) return "";
  const club = teamName(team);
  const window = from === to ? nbaSeasonLabel(from) : `${nbaSeasonLabel(from)} through ${nbaSeasonLabel(to)}`;
  const splitWord = split === "ps" ? "postseason" : "regular season";
  const name = (id: string) => roster.find((player) => player.id === id)?.name ?? "that group";
  if (!on.length && !off.length) {
    return `${club} posted a sample net rating of ${signed(rates.net)} in the ${splitWord} across ${window}.`;
  }
  const onText = on.length ? `${on.map(name).join(" and ")} on the floor` : "";
  const offText = off.length ? `${off.map(name).join(" and ")} off the floor` : "";
  const who = [onText, offText].filter(Boolean).join(" and ");
  const swing = rates.netSwing === 0 ? "in line with" : rates.netSwing > 0 ? `${rates.netSwing.toFixed(1)} points better than` : `${Math.abs(rates.netSwing).toFixed(1)} points worse than`;
  return `With ${who}, ${club} posted a sample net rating of ${signed(rates.net)} in the ${splitWord}, ${swing} the club’s overall mark in this window.`;
}

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

export function parseLineupQuery(params: URLSearchParams): LineupQuery {
  const team = (params.get("team") ?? "DEN").toUpperCase();
  const from = clampSeason(Number((params.get("from") ?? String(NBA_DESK_SEASON)).slice(0, 4)));
  const to = clampSeason(Number((params.get("to") ?? String(NBA_DESK_SEASON)).slice(0, 4)));
  const split: SeasonSplit = params.get("split") === "ps" ? "ps" : "rs";
  const garbage = params.get("garbage");
  const leverage = params.get("leverage");
  const opponent = params.get("opp");
  const location = params.get("loc");
  return {
    team: sample.teams.some((row) => row.abbr === team) ? team : "DEN",
    from: Math.min(from, to),
    to: Math.max(from, to),
    split,
    players: splitIds(params.get("players")),
    on: splitIds(params.get("on")),
    off: splitIds(params.get("off")),
    garbage: garbage === "exclude" || garbage === "only" ? garbage : "all",
    leverage: leverage === "low" || leverage === "medium" || leverage === "high" || leverage === "clutch" ? leverage : "all",
    opponent: opponent === "top" || opponent === "middle" || opponent === "bottom" ? opponent : "all",
    location: location === "home" || location === "away" ? location : "all",
    minPoss: Math.max(0, Number(params.get("min") ?? "80") || 0),
    minMin: Math.max(0, Number(params.get("minmin") ?? "48") || 0),
    luck: Math.min(100, Math.max(0, Number(params.get("luck") ?? "0") || 0)),
    wowy: params.get("on-off") ?? params.get("onoff") ?? params.get("wowy") ?? "",
    size: Math.min(5, Math.max(2, Number(params.get("size") ?? "5") || 5)),
    order: params.get("order") === "worst" ? "worst" : "best",
  };
}

function splitIds(value: string | null): string[] {
  if (!value) return [];
  return value.split(",").map((id) => id.trim()).filter(Boolean).slice(0, 5);
}

function liveRates(stints: LiveStint[], teamNet: number, luck = 0): LineupRates | null {
  if (!stints.length) return null;
  const poss = stints.reduce((sum, stint) => sum + stint.poss, 0);
  const min = stints.reduce((sum, stint) => sum + stint.min, 0);
  if (poss <= 0 || min <= 0) return null;
  const weight = (pick: (stint: LiveStint) => number) => {
    let sum = 0;
    let used = 0;
    for (const stint of stints) {
      const value = pick(stint);
      if (!Number.isFinite(value) || stint.poss <= 0) continue;
      sum += value * stint.poss;
      used += stint.poss;
    }
    return used > 0 ? sum / used : Number.NaN;
  };
  const blend = Math.min(1, Math.max(0, luck / 100));
  const adjusted = stints.map((stint) => {
    if (!blend || stint.oppFg3a == null || stint.oppFta == null || stint.oppPts == null || stint.oppFga == null) return stint;
    const adj = luckAdjust({
      pts: stint.oppPts,
      fgm: stint.oppFgm ?? 0,
      fga: stint.oppFga,
      fg3m: stint.oppFg3m ?? 0,
      fg3a: stint.oppFg3a,
      ftm: stint.oppFtm ?? 0,
      fta: stint.oppFta,
      tov: 0,
      oreb: 0,
      dreb: 0,
      passTov: 0,
      liveTov: 0,
      offFoulsDrawn: 0,
      ownMissReb: 0,
      teamMissReb: 0,
    }, luck);
    const def = stint.poss > 0 ? (100 * adj.pts) / stint.poss : stint.def;
    const dEfg = stint.oppFga > 0 ? ((adj.fgm + 0.5 * adj.fg3m) / stint.oppFga) * 100 : stint.dEfg;
    const oppTs = stint.oppFga + 0.44 * stint.oppFta > 0 ? (adj.pts / (2 * (stint.oppFga + 0.44 * stint.oppFta))) * 100 : stint.oppTs;
    return { ...stint, def, net: stint.off - def, dEfg, oppTs };
  });
  const weightAdjusted = (pick: (stint: LiveStint) => number) => {
    let sum = 0;
    let used = 0;
    for (const stint of adjusted) {
      const value = pick(stint);
      if (!Number.isFinite(value) || stint.poss <= 0) continue;
      sum += value * stint.poss;
      used += stint.poss;
    }
    return used > 0 ? sum / used : Number.NaN;
  };
  const offAdj = weightAdjusted((stint) => stint.off);
  const def = weightAdjusted((stint) => stint.def);
  const net = offAdj - def;
  const blank = Number.NaN;
  const pick = (key: keyof LiveStint) => weight((stint) => {
    const value = stint[key];
    return typeof value === "number" ? value : Number.NaN;
  });
  return {
    poss: Math.round(poss),
    min: Math.round(min * 10) / 10,
    net: round1(net),
    off: round1(offAdj),
    def: round1(def),
    pace: round1(weight((stint) => stint.pace)),
    ts: round1(weight((stint) => stint.ts)),
    efg: round1(weight((stint) => stint.efg)),
    netSwing: round1(net - teamNet),
    oEfg: round1(weight((stint) => stint.efg)),
    dEfg: round1(weightAdjusted((stint) => stint.dEfg ?? Number.NaN)),
    oTov: round1(weight((stint) => stint.oTov)),
    dTov: round1(pick("dTov")),
    oOreb: round1(weight((stint) => stint.oOreb)),
    dOreb: round1(weight((stint) => stint.dreb)),
    oFtr: round1(pick("oFtr")),
    dFtr: round1(pick("dFtr")),
    rimFreq: blank,
    rimFg: blank,
    midFreq: blank,
    midFg: blank,
    c3Freq: blank,
    c3Fg: blank,
    ab3Freq: blank,
    ab3Fg: blank,
    oppRimFreq: blank,
    oppRimFg: blank,
    oppMidFreq: blank,
    oppMidFg: blank,
    oppC3Freq: blank,
    oppC3Fg: blank,
    oppAb3Freq: blank,
    oppAb3Fg: blank,
    passTov: round1(pick("passTov")),
    sTov: round1(pick("sTov")),
    ofd: round1(pick("ofd")),
    ownMiss: round1(pick("ownMiss")),
    teamMiss: round1(pick("teamMiss")),
  };
}

function liveMatches(stint: LiveStint, query: LineupQuery): boolean {
  if (query.location === "home" && !stint.home) return false;
  if (query.location === "away" && stint.home) return false;
  if (query.opponent !== "all" && stint.opponent !== query.opponent) return false;
  return true;
}

function fiveKey(players: string[]): string {
  return players.slice().sort().join(",");
}

function enrichLiveStints(stints: LiveStint[], parsed: ParsedGame[], teamId: number): LiveStint[] {
  const byGame = new Map(parsed.filter((game) => game.ok).map((game) => [game.gameId, game]));
  return stints.map((stint) => {
    const game = byGame.get(stint.gameId);
    if (!parsedGameUsable(game)) return stint;
    const showPass = passTurnoversAreExposed(game.coverage);
    const showLive = liveTurnoversAreExposed(game.coverage);
    const showFoul = offensiveFoulsAreExposed(game.coverage);
    const showMiss = missSplitIsExposed(game.coverage);
    const teamIsHome = game.homeId === teamId;
    const matched = game.segments
      .map((segment) => orientSegment(segment, teamIsHome))
      .filter((segment) => fiveKey(segment.players) === fiveKey(stint.players));
    if (!matched.length) return stint;
    const team = matched.reduce((box, segment) => addSide(box, segment.team), emptySide());
    const opp = matched.reduce((box, segment) => addSide(box, segment.opp), emptySide());
    const seconds = matched.reduce((sum, segment) => sum + segment.seconds, 0);
    const rates = ratesFromBox(team, opp, seconds);
    if (!rates) return stint;
    const garbagePoss = matched.filter((segment) => segment.garbage).reduce((sum, segment) => sum + Math.max(0, ratesFromBox(segment.team, segment.opp, segment.seconds)?.poss ?? 0), 0);
    const clutchPoss = matched.filter((segment) => segment.clutch).reduce((sum, segment) => sum + Math.max(0, ratesFromBox(segment.team, segment.opp, segment.seconds)?.poss ?? 0), 0);
    return {
      ...stint,
      dEfg: rates.dEfg,
      dTov: rates.dTov,
      dreb: Number.isFinite(stint.dreb) ? stint.dreb : rates.dOreb,
      oFtr: rates.oFtr,
      dFtr: rates.dFtr,
      oppTs: ratesFromBox(opp, team, seconds)?.ts,
      oppFgm: opp.fgm,
      oppFga: opp.fga,
      oppFg3m: opp.fg3m,
      oppFg3a: opp.fg3a,
      oppFtm: opp.ftm,
      oppFta: opp.fta,
      oppPts: opp.pts,
      passTov: showPass ? rates.passTov : undefined,
      sTov: showLive ? rates.sTov : undefined,
      ofd: showFoul ? rates.ofd : undefined,
      ownMiss: showMiss ? rates.ownMiss : undefined,
      teamMiss: showMiss ? rates.teamMiss : undefined,
      garbagePoss,
      clutchPoss,
      playPoss: rates.poss,
    };
  });
}

function emptySide() {
  return { pts: 0, fgm: 0, fga: 0, fg3m: 0, fg3a: 0, ftm: 0, fta: 0, tov: 0, oreb: 0, dreb: 0, passTov: 0, liveTov: 0, offFoulsDrawn: 0, ownMissReb: 0, teamMissReb: 0 };
}

function addSide(into: ReturnType<typeof emptySide>, extra: ReturnType<typeof emptySide>) {
  const next = { ...into };
  for (const key of Object.keys(next) as Array<keyof typeof next>) next[key] += extra[key];
  return next;
}

function playFilteredStints(
  parsed: ParsedGame[],
  teamId: number,
  query: LineupQuery,
  base: LiveStint[],
): LiveStint[] | null {
  const usable = parsed.filter((game) => parsedGameUsable(game));
  if (!usable.length) return null;
  const meta = new Map(base.map((stint) => [stint.gameId, stint]));
  const rows: LiveStint[] = [];
  for (const game of usable) {
    const teamIsHome = game.homeId === teamId;
    const sample = meta.get(game.gameId);
    for (const segment of game.segments) {
      if (query.garbage === "exclude" && segment.garbage) continue;
      if (query.garbage === "only" && !segment.garbage) continue;
      if (query.leverage === "clutch" && !segment.clutch) continue;
      const oriented = orientSegment(segment, teamIsHome);
      const rates = ratesFromBox(oriented.team, oriented.opp, oriented.seconds);
      if (!rates) continue;
      rows.push({
        players: oriented.players,
        names: oriented.players,
        poss: rates.poss,
        min: rates.min,
        off: rates.off,
        def: rates.def,
        net: rates.net,
        pace: rates.min > 0 ? (48 * rates.poss) / rates.min : 0,
        ts: rates.ts,
        efg: rates.efg,
        oTov: rates.oTov,
        oOreb: rates.oOreb,
        dreb: rates.dOreb,
        home: teamIsHome,
        opponent: sample?.opponent ?? "unknown",
        gameId: game.gameId,
        dEfg: rates.dEfg,
        dTov: rates.dTov,
        oFtr: rates.oFtr,
        dFtr: rates.dFtr,
        oppTs: ratesFromBox(oriented.opp, oriented.team, oriented.seconds)?.ts,
        oppFgm: oriented.opp.fgm,
        oppFga: oriented.opp.fga,
        oppFg3m: oriented.opp.fg3m,
        oppFg3a: oriented.opp.fg3a,
        oppFtm: oriented.opp.ftm,
        oppFta: oriented.opp.fta,
        oppPts: oriented.opp.pts,
        passTov: passTurnoversAreExposed(game.coverage) ? rates.passTov : undefined,
        sTov: liveTurnoversAreExposed(game.coverage) ? rates.sTov : undefined,
        ofd: offensiveFoulsAreExposed(game.coverage) ? rates.ofd : undefined,
        ownMiss: missSplitIsExposed(game.coverage) ? rates.ownMiss : undefined,
        teamMiss: missSplitIsExposed(game.coverage) ? rates.teamMiss : undefined,
      });
    }
  }
  return rows;
}

function sixFactorRead(stints: LiveStint[], player: LineupPlayer | undefined, luck: number): SixFactorRead | null {
  if (!player) return null;
  const on = liveRates(stints.filter((stint) => stint.players.includes(player.id)), 0, luck);
  const off = liveRates(stints.filter((stint) => !stint.players.includes(player.id)), 0, luck);
  if (!on || !off) return null;
  const channel = (id: SixFactorChannel["id"], onValue: number, offValue: number): SixFactorChannel => ({
    id,
    on: round1(onValue),
    off: round1(offValue),
    gap: round1(onValue - offValue),
  });
  const adjusted = stints.map((stint) => {
    if (!(luck > 0) || stint.oppFga == null || stint.oppFta == null || stint.oppPts == null) return stint;
    const adj = luckAdjust({
      pts: stint.oppPts,
      fgm: stint.oppFgm ?? 0,
      fga: stint.oppFga,
      fg3m: stint.oppFg3m ?? 0,
      fg3a: stint.oppFg3a ?? 0,
      ftm: stint.oppFtm ?? 0,
      fta: stint.oppFta,
      tov: 0, oreb: 0, dreb: 0, passTov: 0, liveTov: 0, offFoulsDrawn: 0, ownMissReb: 0, teamMissReb: 0,
    }, luck);
    const oppTs = stint.oppFga + 0.44 * stint.oppFta > 0 ? (adj.pts / (2 * (stint.oppFga + 0.44 * stint.oppFta))) * 100 : stint.oppTs;
    return { ...stint, oppTs };
  });
  const onOppTs = weighted(adjusted.filter((stint) => stint.players.includes(player.id)), (stint) => stint.oppTs);
  const offOppTs = weighted(adjusted.filter((stint) => !stint.players.includes(player.id)), (stint) => stint.oppTs);
  return {
    id: player.id,
    name: player.name,
    channels: [
      channel("oTs", on.ts, off.ts),
      channel("oTov", on.oTov, off.oTov),
      channel("oReb", on.oOreb, off.oOreb),
      channel("dTs", onOppTs, offOppTs),
      channel("dTov", on.dTov, off.dTov),
      channel("dReb", on.dOreb, off.dOreb),
    ],
  };
}

function weighted(stints: LiveStint[], pick: (stint: LiveStint) => number | undefined): number {
  let sum = 0;
  let used = 0;
  for (const stint of stints) {
    const value = pick(stint);
    if (value == null || !Number.isFinite(value) || stint.poss <= 0) continue;
    sum += value * stint.poss;
    used += stint.poss;
  }
  return used > 0 ? sum / used : Number.NaN;
}

function rapmBoard(parsed: ParsedGame[], stints: LiveStint[], roster: LineupPlayer[], teamId: number): RapmBoard | null {
  const reconstructed = parsed.filter((game) => game.ok && game.segments.length);
  const observations = reconstructed.length
    ? reconstructed.flatMap((game) => game.segments.flatMap((segment) => {
        const homePoss = ratesFromBox(segment.home, segment.away, segment.seconds)?.poss ?? 0;
        if (!(homePoss > 0)) return [];
        const margin = (100 * (segment.home.pts - segment.away.pts)) / homePoss;
        return [{ offense: segment.homePlayers, defense: segment.awayPlayers, margin, poss: homePoss }];
      }))
    : stints.map((stint) => ({ offense: stint.players, defense: [] as string[], margin: stint.net, poss: stint.poss }));
  if (observations.length < 4) return null;
  const fitted = ridgeRapm(observations);
  const names = new Map(roster.map((player) => [player.id, player.name]));
  const rows = fitted
    .filter((row) => names.has(row.id))
    .map((row) => ({ id: row.id, name: names.get(row.id) ?? row.id, rapm: row.rapm, poss: row.poss }))
    .sort((a, b) => b.rapm - a.rapm);
  if (!rows.length) return null;
  void teamId;
  return { opponentAdjusted: reconstructed.length > 0, lambda: 3000, rows };
}

function liveCombo(stint: LiveStint, on: string[], off: string[]): boolean {
  return on.every((id) => stint.players.includes(id)) && off.every((id) => !stint.players.includes(id));
}

async function loadLiveLineups(query: LineupQuery): Promise<LineupPayload | null> {
  const seasons = nbaSeasonYears(query.from, query.to);
  const pool = await loadLiveLineupPool(query.team, seasons, query.split);
  if (!pool) return null;
  const roster = pool.roster;
  const known = new Set(roster.map((player) => player.id));
  const on = query.on.filter((id) => known.has(id)).slice(0, 5);
  const off = query.off.filter((id) => known.has(id) && !on.includes(id)).slice(0, 5 - on.length);
  const selectedIds = [...new Set([...query.players, ...on, ...off].filter((id) => known.has(id)))].slice(0, 5);
  const teamId = NBA_TEAMS.find((team) => team.abbr === query.team)?.id ?? 0;
  const playGames = (pool.games ?? []).filter((game) => game.season >= NBA_PLAYS_FIRST_SEASON);
  const gameKey = playGames.map((game) => game.id).sort((a, b) => a - b).join(",");
  const snapKey = `lineup-snap:${query.team}:${query.from}:${query.to}:${query.split}:${query.on.join(",")}:${query.off.join(",")}:${query.players.join(",")}:${query.garbage}:${query.leverage}:${query.opponent}:${query.location}:${query.minPoss}:${query.minMin}:${query.luck}:${query.size}:${query.order}:${gameKey}`;
  await cacheHydrate(snapKey);
  const prior = cachePeek<{ gameKey: string; gamesParsed: number; status: string; payload: LineupPayload }>(snapKey);
  if (prior?.status === "ready" && prior.gameKey === gameKey && prior.payload) return prior.payload;
  await hydrateParsedGames(playGames.map((game) => game.id));
  // Play-by-play parsing runs in the background (kept alive by after() on Vercel). The page shows
  // "warming" and polls until it lands, so the request itself never waits on it.
  kickPlayWarm(`plays:${query.team}:${query.from}:${query.to}:${query.split}`, playGames);
  kickLeaguePlayWarm(playGames);
  void warmLeagueSeason(query.from, query.split);
  await hydrateParsedGames(playGames.map((game) => game.id));
  const parsed = collectParsed(playGames.map((game) => game.id));
  const coverage = engineCoverage(parsed);
  const settled = playGames.filter((game) => readSettledGame(game.id)).length;
  const warming = settled < playGames.length;
  const playEngine: PlayEngineStatus = {
    ...coverage,
    status: !playGames.length ? "unavailable" : warming ? "warming" : "ready",
    gamesNeeded: playGames.length,
    gamesParsed: settled,
  };
  const situational = query.garbage !== "all" || query.leverage !== "all";
  const enriched = enrichLiveStints(pool.stints, parsed, teamId);
  const playRows = situational ? playFilteredStints(parsed, teamId, query, enriched) : null;
  const source = playRows ?? enriched;
  const filtered = source.filter((stint) => liveMatches(stint, query));
  const teamRates = liveRates(filtered, 0, query.luck);
  const teamNet = teamRates?.net ?? 0;
  const selectedStints = filtered.filter((stint) => liveCombo(stint, on, off));
  const selected = liveRates(selectedStints, teamNet, query.luck);
  const summary = selected && selected.poss >= query.minPoss ? selected : null;
  const masks = comboMasks(selectedIds.length);
  const combos: LineupCombo[] = [
    { id: "club", label: "Club overall", on: [], off: [], rates: teamRates && teamRates.poss >= query.minPoss ? { ...teamRates, netSwing: 0 } : null },
  ];
  for (const mask of masks) {
    const comboOn = selectedIds.filter((_, index) => mask[index] === "on");
    const comboOff = selectedIds.filter((_, index) => mask[index] === "off");
    const rates = liveRates(filtered.filter((stint) => liveCombo(stint, comboOn, comboOff)), teamNet, query.luck);
    if (rates && rates.poss < query.minPoss) continue;
    combos.push({
      id: `${comboOn.join("+")}|${comboOff.join("+")}`,
      label: labelFor(roster, comboOn, comboOff),
      on: comboOn,
      off: comboOff,
      rates,
    });
  }
  const anchor = on.length ? on : selectedIds.slice(0, 1);
  const anchorStints = anchor.length ? filtered.filter((stint) => anchor.every((id) => stint.players.includes(id))) : filtered;
  const anchorPoss = anchorStints.reduce((sum, stint) => sum + stint.poss, 0) || 1;
  const teammates = roster
    .filter((player) => !anchor.includes(player.id))
    .map((player) => {
      const shared = anchorStints.filter((stint) => stint.players.includes(player.id));
      const rates = liveRates(shared, teamNet, query.luck);
      const timePct = round1((shared.reduce((sum, stint) => sum + stint.poss, 0) / anchorPoss) * 100);
      return { id: player.id, name: player.name, timePct, support: rates?.net ?? 0 };
    })
    .filter((row) => row.timePct > 0)
    .sort((a, b) => b.timePct - a.timePct)
    .slice(0, 6);
  const topLineups = liveTopGroups(roster, filtered, query, teamNet);
  const wowyPlayer = roster.find((player) => player.id === query.wowy) ?? roster.find((player) => player.id === on[0]);
  const wowy = wowyPlayer
    ? {
        id: wowyPlayer.id,
        name: wowyPlayer.name,
        on: liveRates(filtered.filter((stint) => stint.players.includes(wowyPlayer.id)), teamNet, query.luck),
        off: liveRates(filtered.filter((stint) => !stint.players.includes(wowyPlayer.id)), teamNet, query.luck),
      }
    : null;
  const club = roster[0]?.team ? teamName(query.team) : query.team;
  const payload: LineupPayload = {
    mode: "live",
    modeLabel: `Live ${nbaSeasonLabel(query.from === query.to ? query.from : NBA_DESK_SEASON)}`,
    note: liveNote(situational, Boolean(playRows), query.luck, playEngine),
    team: query.team,
    teamName: club,
    from: query.from,
    to: query.to,
    split: query.split,
    empty: pool.empty,
    emptyReason: pool.empty
      ? `${teamName(query.team)} did not play in the postseason in the selected ${query.from === query.to ? "season" : "seasons"}. This lineup view stays empty for that split.`
      : "",
    roster,
    seasons: nbaSeasonYears(),
    summary: pool.empty ? null : summary ?? (on.length || off.length ? null : teamRates),
    takeaway: pool.empty ? "" : liveTakeaway(query, summary ?? (on.length || off.length ? null : teamRates), on, off, roster),
    combos: pool.empty ? [] : combos,
    teammates: pool.empty ? [] : teammates,
    topLineups: pool.empty ? [] : topLineups,
    wowy: pool.empty ? null : wowy,
    goatLineups: "ready",
    updatedAt: cachedUpdatedAt() || new Date().toISOString(),
    playEngine,
    sixFactors: pool.empty ? null : sixFactorRead(filtered, wowyPlayer, query.luck),
    rapm: pool.empty ? null : rapmBoard(parsed, enriched, roster, teamId),
  };
  if (prior && prior.gamesParsed > (payload.playEngine?.gamesParsed ?? 0)) return prior.payload;
  if (!prior || (payload.playEngine?.gamesParsed ?? 0) >= prior.gamesParsed) {
    await cacheSetAndWait(snapKey, {
      gameKey,
      gamesParsed: payload.playEngine?.gamesParsed ?? 0,
      status: payload.playEngine?.status ?? "warming",
      payload,
    }, TTL.finished);
  }
  return payload;
}

function liveNote(situational: boolean, usedPlays: boolean, luck: number, engine: PlayEngineStatus): string {
  const parts = [
    "Live BALLDONTLIE GOAT lineup stats. Shared minutes and ratings are summed from five-player lineup rows.",
    "OFF eFG%, OFF TOV%, OFF OREB%, and DEF DREB% come from those GOAT lineup rows.",
  ];
  if (engine.reconstructed) {
    parts.push("OFF FTR, DEF eFG%, DEF TOV%, and DEF FTR are computed from BALLDONTLIE plays once the on-court five is rebuilt from starters and substitutions.");
  } else if (engine.status === "warming") {
    parts.push("Play parsing runs in the background and does not hold up this page. Missing four-factor columns stay blank until a game is parsed.");
  } else {
    parts.push("OFF FTR, DEF eFG%, DEF TOV%, and DEF FTR stay blank when plays cannot be tied to an on-court five.");
  }
  if (situational && !usedPlays) parts.push("Garbage-time and clutch filters need parsed plays, so this board is still showing all possessions.");
  if (situational && usedPlays) parts.push("This situational board uses play-by-play stints tagged from score margin, period, and clock.");
  if (luck > 0) parts.push("The shooting-luck slider pulls opponent three-point makes and free-throw makes toward league baselines of 36.2% and 78.0%.");
  if (engine.unavailable.length) parts.push(`Not printed, because the parsed plays did not expose them: ${engine.unavailable.join(", ")}.`);
  return parts.join(" ");
}

function liveTakeaway(query: LineupQuery, rates: LineupRates | null, on: string[], off: string[], roster: LineupPlayer[]): string {
  if (!rates) return "";
  const club = teamName(query.team);
  const window = query.from === query.to ? nbaSeasonLabel(query.from) : `${nbaSeasonLabel(query.from)} through ${nbaSeasonLabel(query.to)}`;
  const splitWord = query.split === "ps" ? "postseason" : "regular season";
  const name = (id: string) => roster.find((player) => player.id === id)?.name ?? "that group";
  if (!on.length && !off.length) {
    return `${club} posted a net rating of ${signed(rates.net)} in the ${splitWord} across ${window}.`;
  }
  const onText = on.length ? `${on.map(name).join(" and ")} on the floor` : "";
  const offText = off.length ? `${off.map(name).join(" and ")} off the floor` : "";
  const who = [onText, offText].filter(Boolean).join(" and ");
  const swing = rates.netSwing === 0 ? "in line with" : rates.netSwing > 0 ? `${rates.netSwing.toFixed(1)} points better than` : `${Math.abs(rates.netSwing).toFixed(1)} points worse than`;
  return `With ${who}, ${club} posted a net rating of ${signed(rates.net)} in the ${splitWord}, ${swing} the club’s overall mark in this window.`;
}

function liveTopGroups(roster: LineupPlayer[], pool: LiveStint[], query: LineupQuery, teamNet: number): TopLineup[] {
  const ids = roster.map((player) => player.id);
  const candidates: TopLineup[] = [];
  for (const group of combinations(ids, query.size)) {
    const rates = liveRates(pool.filter((stint) => group.every((id) => stint.players.includes(id))), teamNet, query.luck);
    if (!rates || rates.poss <= 0) continue;
    candidates.push({
      size: query.size,
      names: group.map((id) => roster.find((player) => player.id === id)?.name ?? "—"),
      rates,
      smallSample: rates.min < 48 || rates.poss < 80,
    });
  }
  let rows = candidates.filter((row) => row.rates.min >= query.minMin && row.rates.poss >= query.minPoss);
  // A narrow filter (clutch, home only, garbage time) can leave no group over the usual floor.
  // Then show the groups with the most possessions instead of an empty table, marked as small samples.
  if (!rows.length && candidates.length) {
    const floor = Math.max(10, Math.round(query.minPoss / 4));
    rows = candidates.filter((row) => row.rates.poss >= floor).map((row) => ({ ...row, smallSample: true }));
  }
  const ranked = rows.sort((a, b) => query.order === "worst" ? a.rates.net - b.rates.net : b.rates.net - a.rates.net);
  return ranked.slice(0, 8);
}

const leagueWarm = globalThis as unknown as { ppLeaguePlayWarm?: string };

async function warmLeagueSeason(season: number, split: LineupQuery["split"]): Promise<void> {
  const token = `${season}:${split}`;
  if (leagueWarm.ppLeaguePlayWarm === token) return;
  leagueWarm.ppLeaguePlayWarm = token;
  const games: Array<{ id: number; homeId: number; awayId: number; season: number }> = [];
  for (const team of NBA_TEAMS) {
    const rows = ((await fetchGoatTeamGames(season, team.id, split === "ps")) ?? []) as Array<{
      id?: number;
      status?: string;
      status_state?: string;
      home_team?: { id?: number };
      visitor_team?: { id?: number };
      home_team_id?: number;
      visitor_team_id?: number;
    }>;
    for (const game of rows) {
      if (!isFinalGame(game)) continue;
      const id = Number(game.id);
      const homeId = Number(game.home_team?.id ?? game.home_team_id);
      const awayId = Number(game.visitor_team?.id ?? game.visitor_team_id);
      if (Number.isInteger(id) && id > 0 && homeId && awayId) games.push({ id, homeId, awayId, season });
    }
  }
  kickLeaguePlayWarm(games);
}

/** Parse the league's finished games during a scheduled run, within a time budget, so lineup play data fills in without visitors. */
export async function advanceLeaguePlays(season: number, split: SeasonSplit, budgetMs: number): Promise<void> {
  if (!goatEnabled()) return;
  const games: Array<{ id: number; homeId: number; awayId: number; season: number }> = [];
  for (const team of NBA_TEAMS) {
    const rows = ((await fetchGoatTeamGames(season, team.id, split === "ps")) ?? []) as Array<{
      id?: number;
      status?: string;
      status_state?: string;
      home_team?: { id?: number };
      visitor_team?: { id?: number };
      home_team_id?: number;
      visitor_team_id?: number;
    }>;
    for (const game of rows) {
      if (!isFinalGame(game)) continue;
      const id = Number(game.id);
      const homeId = Number(game.home_team?.id ?? game.home_team_id);
      const awayId = Number(game.visitor_team?.id ?? game.visitor_team_id);
      if (Number.isInteger(id) && id > 0 && homeId && awayId && !games.some((row) => row.id === id)) games.push({ id, homeId, awayId, season });
    }
  }
  games.sort((a, b) => b.id - a.id);
  await advancePlayWarm(games, budgetMs);
}

export async function loadLineups(query: LineupQuery): Promise<LineupPayload> {
  if (goatEnabled()) {
    const live = await loadLiveLineups(query);
    if (live && (live.roster.length > 0 || live.empty)) return live;
    return {
      mode: "live",
      modeLabel: `Live ${nbaSeasonLabel(query.from === query.to ? query.from : NBA_DESK_SEASON)} unavailable`,
      note: "Live BALLDONTLIE GOAT lineup stats are unavailable right now. Sample stints are not substituted.",
      team: query.team,
      teamName: teamName(query.team),
      from: query.from,
      to: query.to,
      split: query.split,
      empty: true,
      emptyReason: "Live lineup stats from BALLDONTLIE GOAT are not available for this view yet.",
      roster: [],
      seasons: nbaSeasonYears(),
      summary: null,
      takeaway: "",
      combos: [],
      teammates: [],
      topLineups: [],
      wowy: null,
      goatLineups: "ready",
      updatedAt: cachedUpdatedAt() || new Date().toISOString(),
      sixFactors: null,
      rapm: null,
    };
  }
  const seasons = nbaSeasonYears(query.from, query.to);
  const playoffSeasons = query.split === "ps" ? seasons.filter((season) => sampleTeamMadePlayoffs(query.team, season)) : seasons;
  const roster = lineupRoster(query.team, playoffSeasons.length ? playoffSeasons : seasons);
  const known = new Set(roster.map((player) => player.id));
  const on = query.on.filter((id) => known.has(id)).slice(0, 5);
  const off = query.off.filter((id) => known.has(id) && !on.includes(id)).slice(0, 5 - on.length);
  const selectedIds = [...new Set([...query.players, ...on, ...off].filter((id) => known.has(id)))].slice(0, 5);
  const empty = query.split === "ps" && playoffSeasons.length === 0;
  const base: LineupPayload = {
    mode: "sample",
    modeLabel: "Sample Lineup & On/Off Dataset",
    note: "Illustrative lineup stints so every club, season, and on/off combination can be read before a live possession feed is connected. Not official league lineup statistics.",
    team: query.team,
    teamName: teamName(query.team),
    from: query.from,
    to: query.to,
    split: query.split,
    empty,
    emptyReason: empty
      ? `${teamName(query.team)} did not play in the postseason in the selected ${query.from === query.to ? "season" : "seasons"}. This lineup view stays empty for that split.`
      : "",
    roster,
    seasons: nbaSeasonYears(),
    summary: null,
    takeaway: "",
    combos: [],
    teammates: [],
    topLineups: [],
    wowy: null,
    goatLineups: goatEnabled() ? "ready" : "unused",
  };
  if (empty) return base;

  const pool = playoffSeasons.flatMap((season) => buildStints(query.team, season, query.split)).filter((stint) => matchesSituation(stint, query));
  const teamRates = aggregate(pool, query.luck, 0);
  const teamNet = teamRates?.net ?? 0;
  const selectedStints = pool.filter((stint) => matchesCombo(stint, on, off));
  const selected = aggregate(selectedStints, query.luck, teamNet);
  const summary = selected && selected.poss >= query.minPoss ? selected : null;

  const masks = comboMasks(selectedIds.length);
  const combos: LineupCombo[] = [
    { id: "club", label: "Club overall", on: [], off: [], rates: teamRates && teamRates.poss >= query.minPoss ? { ...teamRates, netSwing: 0 } : null },
  ];
  for (const mask of masks) {
    const comboOn = selectedIds.filter((_, index) => mask[index] === "on");
    const comboOff = selectedIds.filter((_, index) => mask[index] === "off");
    const rates = aggregate(pool.filter((stint) => matchesCombo(stint, comboOn, comboOff)), query.luck, teamNet);
    if (rates && rates.poss < query.minPoss) continue;
    combos.push({
      id: `${comboOn.join("+")}|${comboOff.join("+")}`,
      label: labelFor(roster, comboOn, comboOff),
      on: comboOn,
      off: comboOff,
      rates,
    });
  }

  const anchor = on.length ? on : selectedIds.slice(0, 1);
  const anchorStints = anchor.length ? pool.filter((stint) => anchor.every((id) => stint.players.includes(id))) : pool;
  const anchorPoss = anchorStints.reduce((sum, stint) => sum + stint.poss, 0) || 1;
  const teammates = roster
    .filter((player) => !anchor.includes(player.id))
    .map((player) => {
      const shared = anchorStints.filter((stint) => stint.players.includes(player.id));
      const rates = aggregate(shared, query.luck, teamNet);
      const timePct = round1((shared.reduce((sum, stint) => sum + stint.poss, 0) / anchorPoss) * 100);
      return { id: player.id, name: player.name, timePct, support: rates?.net ?? 0 };
    })
    .filter((row) => row.timePct > 0)
    .sort((a, b) => b.timePct - a.timePct)
    .slice(0, 6);

  const topLineups = topGroups(roster, pool, query, teamNet);
  const wowyPlayer = roster.find((player) => player.id === query.wowy) ?? roster.find((player) => player.id === on[0]);
  const wowy = wowyPlayer
    ? {
        id: wowyPlayer.id,
        name: wowyPlayer.name,
        on: aggregate(pool.filter((stint) => stint.players.includes(wowyPlayer.id)), query.luck, teamNet),
        off: aggregate(pool.filter((stint) => !stint.players.includes(wowyPlayer.id)), query.luck, teamNet),
      }
    : null;

  return {
    ...base,
    summary: summary ?? (on.length || off.length ? null : teamRates),
    takeaway: takeaway(query.team, summary ?? (on.length || off.length ? null : teamRates), on, off, roster, query.split, query.from, query.to),
    combos,
    teammates,
    topLineups,
    wowy,
  };
}

function combinations(ids: string[], size: number): string[][] {
  const out: string[][] = [];
  const walk = (start: number, acc: string[]) => {
    if (acc.length === size) {
      out.push(acc);
      return;
    }
    for (let i = start; i < ids.length; i += 1) walk(i + 1, [...acc, ids[i]]);
  };
  walk(0, []);
  return out;
}

function topGroups(roster: LineupPlayer[], pool: Stint[], query: LineupQuery, teamNet: number): TopLineup[] {
  const ids = roster.map((player) => player.id);
  const rows: TopLineup[] = [];
  for (const group of combinations(ids, query.size)) {
    const rates = aggregate(pool.filter((stint) => group.every((id) => stint.players.includes(id))), query.luck, teamNet);
    if (!rates || rates.min < query.minMin || rates.poss < query.minPoss) continue;
    rows.push({
      size: query.size,
      names: group.map((id) => roster.find((player) => player.id === id)?.name ?? "—"),
      rates,
      smallSample: rates.min < 48 || rates.poss < 80,
    });
  }
  const ranked = rows.sort((a, b) => query.order === "worst" ? a.rates.net - b.rates.net : b.rates.net - a.rates.net);
  return ranked.slice(0, 8);
}
