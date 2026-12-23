import { cacheGet, cacheHydrateMany, cacheSetAndWait, dedupe, trackBackground, TTL } from "./cache";
import { livePlayerId } from "./nba-goat-map";
import { fetchGoatBoxScore, fetchGoatGameLineups, fetchGoatPlays, goatEnabled, withGoatPriority } from "./nba-goat";
import {
  addCoverage,
  clockSeconds,
  coverageOf,
  emptyBox,
  emptyCoverage,
  isBadPassTurnover,
  isClutchPlay,
  isDefensiveRebound,
  isFreeThrow,
  isGarbagePlay,
  isLiveBallTurnover,
  isMake,
  isMiss,
  isOffensiveFoul,
  isOffensiveRebound,
  isRebound,
  isShotAttempt,
  isSubstitutionPlay,
  isThree,
  isTurnover,
  leadingName,
  liveTurnoversAreExposed,
  missSplitIsExposed,
  normalizeName,
  offensiveFoulsAreExposed,
  parseSubstitution,
  passTurnoversAreExposed,
  possessionsOf,
  rate,
  reboundsAreComplete,
  shotsAreComplete,
  turnoversAreComplete,
  type GoatGameLineup,
  type GoatPlay,
  type PlayCoverage,
  type SideBox,
} from "./nba-plays";
import { isNbaTeamId } from "./nba-teams";

export type PlaySegment = {
  gameId: number;
  homePlayers: string[];
  awayPlayers: string[];
  garbage: boolean;
  clutch: boolean;
  seconds: number;
  home: SideBox;
  away: SideBox;
};

export type ParsedGame = {
  gameId: number;
  ok: boolean;
  reason: string;
  homeId: number;
  awayId: number;
  segments: PlaySegment[];
  coverage: PlayCoverage;
  shotsComplete: boolean;
  turnoversComplete: boolean;
  reboundsComplete: boolean;
};

export type PlayEngineStatus = {
  status: "idle" | "warming" | "ready" | "unavailable";
  gamesNeeded: number;
  gamesParsed: number;
  reconstructed: number;
  coverage: PlayCoverage;
  computed: string[];
  unavailable: string[];
};

type Person = { id: number; name: string; teamId: number };

const warmStore = globalThis as unknown as { ppPlayWarm?: Set<string> };

function warmSet(): Set<string> {
  warmStore.ppPlayWarm ??= new Set();
  return warmStore.ppPlayWarm;
}

function parsedKey(gameId: number): string {
  return `plays-parsed:${gameId}`;
}

export function readParsedGame(gameId: number): ParsedGame | null {
  const cached = cacheGet<ParsedGame>(parsedKey(gameId));
  if (!cached?.ok) return null;
  return cached;
}

export function readSettledGame(gameId: number): boolean {
  const cached = cacheGet<ParsedGame>(parsedKey(gameId));
  return Boolean(cached && (cached.ok || cached.reason));
}

export async function hydrateParsedGames(gameIds: number[]): Promise<void> {
  await cacheHydrateMany(gameIds.map((id) => parsedKey(id)));
}

export function parsedGameUsable(game: ParsedGame | null | undefined): game is ParsedGame {
  return Boolean(game?.ok && game.segments.length);
}

function rosterFromLineups(rows: GoatGameLineup[]): Person[] {
  const people: Person[] = [];
  for (const row of rows) {
    const id = Number(row.player?.id);
    const teamId = Number(row.team?.id ?? row.team_id ?? row.player?.team_id);
    const name = `${row.player?.first_name ?? ""} ${row.player?.last_name ?? ""}`.trim();
    if (!Number.isInteger(id) || id <= 0 || !isNbaTeamId(teamId) || !name) continue;
    people.push({ id, name, teamId });
  }
  return people;
}

function findPerson(people: Person[], name: string, teamId?: number): Person | null {
  const needle = normalizeName(name);
  if (!needle) return null;
  const pool = teamId ? people.filter((person) => person.teamId === teamId) : people;
  const exact = pool.filter((person) => normalizeName(person.name) === needle);
  if (exact.length === 1) return exact[0];
  const last = needle.split(" ").at(-1) ?? "";
  const byLast = pool.filter((person) => normalizeName(person.name).split(" ").at(-1) === last);
  return byLast.length === 1 ? byLast[0] : null;
}

function starters(rows: GoatGameLineup[], teamId: number): number[] {
  return rows
    .filter((row) => row.starter && Number(row.team?.id ?? row.team_id ?? row.player?.team_id) === teamId)
    .map((row) => Number(row.player?.id))
    .filter((id) => Number.isInteger(id) && id > 0);
}

function periodLength(period: number): number {
  return period <= 4 ? 720 : 300;
}

function boxFor(segments: Map<string, PlaySegment>, key: string, seed: PlaySegment): PlaySegment {
  const hit = segments.get(key);
  if (hit) return hit;
  segments.set(key, seed);
  return seed;
}

function addBox(into: SideBox, extra: Partial<SideBox>): void {
  for (const key of Object.keys(extra) as Array<keyof SideBox>) into[key] += extra[key] ?? 0;
}

export function parseGamePlays(input: {
  gameId: number;
  homeId: number;
  awayId: number;
  plays: GoatPlay[];
  lineups: GoatGameLineup[];
}): ParsedGame {
  const coverage = coverageOf(input.plays);
  const fail = (reason: string): ParsedGame => ({
    gameId: input.gameId,
    ok: false,
    reason,
    homeId: input.homeId,
    awayId: input.awayId,
    segments: [],
    coverage,
    shotsComplete: false,
    turnoversComplete: false,
    reboundsComplete: false,
  });
  if (!isNbaTeamId(input.homeId) || !isNbaTeamId(input.awayId)) return fail("Game is outside the 30 NBA clubs.");
  if (!input.plays.length) return fail("No plays were returned.");
  const people = rosterFromLineups(input.lineups);
  const homeStart = starters(input.lineups, input.homeId);
  const awayStart = starters(input.lineups, input.awayId);
  if (homeStart.length !== 5 || awayStart.length !== 5) return fail("Starting fives were incomplete.");
  if (coverage.substitutions === 0 || coverage.substitutionsParsed !== coverage.substitutions) {
    return fail("Substitution text did not identify every player who entered and left.");
  }

  const onHome = new Set(homeStart);
  const onAway = new Set(awayStart);
  const segments = new Map<string, PlaySegment>();
  let lastClock: number | null = null;
  let lastPeriod = 1;
  let lastHomeScore = 0;
  let lastAwayScore = 0;
  let pendingMiss: { shooter: number; teamId: number } | null = null;

  const fiveKey = () => `${[...onHome].sort((a, b) => a - b).join("-")}|${[...onAway].sort((a, b) => a - b).join("-")}`;

  for (const play of input.plays.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))) {
    const period = Number(play.period) || lastPeriod;
    const clock = clockSeconds(play.clock);
    let elapsed = 0;
    if (clock != null && lastClock != null && period === lastPeriod) elapsed = Math.max(0, lastClock - clock);
    else if (clock != null && period !== lastPeriod) elapsed = Math.max(0, (lastClock ?? periodLength(lastPeriod)) + (periodLength(period) - clock));
    if (clock != null) lastClock = clock;
    lastPeriod = period;

    const garbage = isGarbagePlay(play);
    const clutch = isClutchPlay(play);
    const key = `${fiveKey()}|${garbage ? 1 : 0}|${clutch ? 1 : 0}`;
    const segment = boxFor(segments, key, {
      gameId: input.gameId,
      homePlayers: [...onHome].map(livePlayerId).sort(),
      awayPlayers: [...onAway].map(livePlayerId).sort(),
      garbage,
      clutch,
      seconds: 0,
      home: emptyBox(),
      away: emptyBox(),
    });
    segment.seconds += elapsed;

    const homeScore = Number.isFinite(play.home_score) ? Number(play.home_score) : lastHomeScore;
    const awayScore = Number.isFinite(play.away_score) ? Number(play.away_score) : lastAwayScore;
    const homePts = Math.max(0, homeScore - lastHomeScore);
    const awayPts = Math.max(0, awayScore - lastAwayScore);
    segment.home.pts += homePts;
    segment.away.pts += awayPts;
    lastHomeScore = homeScore;
    lastAwayScore = awayScore;

    const teamId = Number(play.team?.id);
    const side = teamId === input.homeId ? segment.home : teamId === input.awayId ? segment.away : null;
    const other = side === segment.home ? segment.away : side === segment.away ? segment.home : null;
    const actorId = play.participants?.[0] ?? findPerson(people, leadingName(play.text), Number.isInteger(teamId) ? teamId : undefined)?.id;

    if (isSubstitutionPlay(play)) {
      const parsed = parseSubstitution(play);
      const subTeam = Number.isInteger(teamId) ? teamId : undefined;
      const incoming = parsed ? findPerson(people, parsed.incoming, subTeam) : null;
      const outgoing = parsed ? findPerson(people, parsed.outgoing, subTeam) : null;
      if (!incoming || !outgoing || incoming.teamId !== outgoing.teamId) return fail("A substitution could not be matched to the game roster.");
      const floor = incoming.teamId === input.homeId ? onHome : incoming.teamId === input.awayId ? onAway : null;
      if (!floor || !floor.has(outgoing.id) || floor.has(incoming.id) || floor.size !== 5) {
        return fail("A substitution did not match the five players on the floor.");
      }
      floor.delete(outgoing.id);
      floor.add(incoming.id);
      pendingMiss = null;
      continue;
    }

    if (!side || !other) {
      if (!isRebound(play)) pendingMiss = isMiss(play) && actorId ? { shooter: actorId, teamId } : pendingMiss;
      continue;
    }

    if (isFreeThrow(play)) {
      side.fta += 1;
      if (isMake(play)) side.ftm += 1;
    } else if (isShotAttempt(play)) {
      side.fga += 1;
      if (isThree(play)) side.fg3a += 1;
      if (isMake(play)) {
        side.fgm += 1;
        if (isThree(play)) side.fg3m += 1;
        pendingMiss = null;
      } else if (isMiss(play) && actorId) {
        pendingMiss = { shooter: actorId, teamId };
      }
    }

    if (isTurnover(play)) {
      side.tov += 1;
      if (isBadPassTurnover(play)) side.passTov += 1;
      if (isLiveBallTurnover(play)) side.liveTov += 1;
    }

    if (isOffensiveFoul(play)) {
      other.offFoulsDrawn += 1;
    }

    if (isRebound(play)) {
      const offensive = isOffensiveRebound(play) || (pendingMiss != null && pendingMiss.teamId === teamId && !isDefensiveRebound(play));
      if (offensive) side.oreb += 1;
      else side.dreb += 1;
      if (offensive && pendingMiss && actorId) {
        if (actorId === pendingMiss.shooter) side.ownMissReb += 1;
        else side.teamMissReb += 1;
        coverage.linkedMissRebounds += 1;
      }
      pendingMiss = null;
    } else if (!isShotAttempt(play) && !isFreeThrow(play)) {
      if (!isTurnover(play)) pendingMiss = null;
    }
  }

  const built = [...segments.values()].filter((segment) => segment.seconds > 0 || segment.home.fga + segment.away.fga + segment.home.tov + segment.away.tov > 0);
  if (!built.length) return fail("Plays did not produce a usable stint.");
  return {
    gameId: input.gameId,
    ok: true,
    reason: "",
    homeId: input.homeId,
    awayId: input.awayId,
    segments: built,
    coverage,
    shotsComplete: shotsAreComplete(coverage),
    turnoversComplete: turnoversAreComplete(coverage),
    reboundsComplete: reboundsAreComplete(coverage),
  };
}

export function engineCoverage(games: ParsedGame[]): PlayEngineStatus {
  const coverage = games.reduce((sum, game) => addCoverage(sum, game.coverage), emptyCoverage());
  const reconstructed = games.filter((game) => game.ok).length;
  const computed: string[] = [];
  const unavailable: string[] = [];
  const shotGames = games.filter((game) => game.ok && game.segments.length > 0);
  if (shotGames.length) computed.push("OFF FTR", "DEF eFG%", "DEF TOV%", "DEF FTR", "shooting-luck adjustment", "garbage-time filter", "clutch filter");
  else unavailable.push("OFF FTR", "DEF eFG%", "DEF TOV%", "DEF FTR", "shooting-luck adjustment", "garbage-time filter", "clutch filter");
  if (reconstructed) computed.push("six-factor on/offs", "ridge RAPM");
  else unavailable.push("six-factor on/offs", "ridge RAPM");
  if (games.some((game) => game.ok && passTurnoversAreExposed(game.coverage))) computed.push("PASSTOV%");
  else unavailable.push("PASSTOV%");
  if (games.some((game) => game.ok && liveTurnoversAreExposed(game.coverage))) computed.push("sTOV%");
  else unavailable.push("sTOV%");
  if (games.some((game) => game.ok && offensiveFoulsAreExposed(game.coverage))) computed.push("Offensive Fouls Drawn");
  else unavailable.push("Offensive Fouls Drawn");
  if (games.some((game) => game.ok && missSplitIsExposed(game.coverage))) computed.push("OwnMiss%", "TeamMiss%");
  else unavailable.push("OwnMiss%", "TeamMiss%");
  return {
    status: games.length && games.every((game) => game.coverage.plays > 0) ? "ready" : games.length ? "warming" : "idle",
    gamesNeeded: games.length,
    gamesParsed: games.length,
    reconstructed,
    coverage,
    computed,
    unavailable,
  };
}

export function orientSegment(segment: PlaySegment, teamIsHome: boolean): {
  players: string[];
  opponents: string[];
  team: SideBox;
  opp: SideBox;
  garbage: boolean;
  clutch: boolean;
  seconds: number;
  gameId: number;
} {
  return {
    players: teamIsHome ? segment.homePlayers : segment.awayPlayers,
    opponents: teamIsHome ? segment.awayPlayers : segment.homePlayers,
    team: teamIsHome ? segment.home : segment.away,
    opp: teamIsHome ? segment.away : segment.home,
    garbage: segment.garbage,
    clutch: segment.clutch,
    seconds: segment.seconds,
    gameId: segment.gameId,
  };
}

export function ratesFromBox(team: SideBox, opp: SideBox, seconds: number): {
  poss: number;
  min: number;
  off: number;
  def: number;
  net: number;
  ts: number;
  efg: number;
  oEfg: number;
  dEfg: number;
  oTov: number;
  dTov: number;
  oOreb: number;
  dOreb: number;
  oFtr: number;
  dFtr: number;
  passTov: number;
  sTov: number;
  ofd: number;
  ownMiss: number;
  teamMiss: number;
} | null {
  const poss = possessionsOf(team);
  const oppPoss = possessionsOf(opp);
  if (!(poss > 0) || !(seconds > 0)) return null;
  const off = (100 * team.pts) / poss;
  const def = oppPoss > 0 ? (100 * opp.pts) / oppPoss : Number.NaN;
  const orebDen = team.oreb + opp.dreb;
  const drebDen = opp.oreb + team.dreb;
  const missReb = team.ownMissReb + team.teamMissReb;
  return {
    poss,
    min: seconds / 60,
    off,
    def,
    net: off - def,
    ts: rate(team.pts, 2 * (team.fga + 0.44 * team.fta)),
    efg: rate(team.fgm + 0.5 * team.fg3m, team.fga),
    oEfg: rate(team.fgm + 0.5 * team.fg3m, team.fga),
    dEfg: rate(opp.fgm + 0.5 * opp.fg3m, opp.fga),
    oTov: rate(team.tov, team.fga + 0.44 * team.fta + team.tov),
    dTov: rate(opp.tov, opp.fga + 0.44 * opp.fta + opp.tov),
    oOreb: rate(team.oreb, orebDen),
    dOreb: rate(team.dreb, drebDen),
    oFtr: rate(team.fta, team.fga),
    dFtr: rate(opp.fta, opp.fga),
    passTov: rate(team.passTov, team.fga + 0.44 * team.fta + team.tov),
    sTov: rate(team.liveTov, team.fga + 0.44 * team.fta + team.tov),
    ofd: oppPoss > 0 ? (100 * team.offFoulsDrawn) / oppPoss : Number.NaN,
    ownMiss: rate(team.ownMissReb, missReb),
    teamMiss: rate(team.teamMissReb, missReb),
  };
}

export function luckAdjust(opp: SideBox, luck: number): SideBox {
  const blend = Math.min(1, Math.max(0, luck / 100));
  if (!blend) return opp;
  const adjThree = opp.fg3m * (1 - blend) + opp.fg3a * LEAGUE_THREE_SAFE * blend;
  const adjFt = opp.ftm * (1 - blend) + opp.fta * LEAGUE_FT_SAFE * blend;
  return {
    ...opp,
    fg3m: adjThree,
    fgm: opp.fgm - opp.fg3m + adjThree,
    ftm: adjFt,
    pts: opp.pts - 3 * opp.fg3m - opp.ftm + 3 * adjThree + adjFt,
  };
}

const LEAGUE_THREE_SAFE = 0.362;
const LEAGUE_FT_SAFE = 0.78;

async function parseAndStore(game: { id: number; homeId: number; awayId: number }): Promise<ParsedGame | null> {
  const cached = readParsedGame(game.id);
  if (cached) return cached;
  return dedupe(parsedKey(game.id), async () => {
    const again = readParsedGame(game.id);
    if (again) return again;
    const [plays, lineups] = await Promise.all([
      fetchGoatPlays(game.id, TTL.finished),
      fetchGoatGameLineups([game.id], TTL.finished),
    ]);
    if (!plays || !lineups) return null;
    void fetchGoatBoxScore(game.id);
    const parsed = parseGamePlays({
      gameId: game.id,
      homeId: game.homeId,
      awayId: game.awayId,
      plays: plays as GoatPlay[],
      lineups: lineups as GoatGameLineup[],
    });
    const settled = parsed.ok ? parsed : { ...parsed, reason: parsed.reason || "BALLDONTLIE plays could not be reconstructed." };
    await cacheSetAndWait(parsedKey(game.id), settled, TTL.finished);
    return settled.ok ? settled : null;
  });
}

/** Parse uncached games for the team a visitor just opened, ahead of background warming. */
export function kickPlayWarm(token: string, games: Array<{ id: number; homeId: number; awayId: number; season: number }>): void {
  if (!goatEnabled()) return;
  const pending = games.filter((game) => game.season >= 2025 && !readSettledGame(game.id));
  if (!pending.length || warmSet().has(token)) return;
  warmSet().add(token);
  void trackBackground(withGoatPriority("core", async () => {
    try {
      for (const game of pending) {
        await hydrateParsedGames([game.id]);
        await parseAndStore(game);
      }
    } finally {
      warmSet().delete(token);
    }
  }));
}

/** Keep the 30-team finished-game parse moving without a long background pause. */
export async function parseFinishedGame(game: { id: number; homeId: number; awayId: number }): Promise<ParsedGame | null> {
  await hydrateParsedGames([game.id]);
  return parseAndStore(game);
}

export function kickLeaguePlayWarm(games: Array<{ id: number; homeId: number; awayId: number; season: number }>): void {
  if (!goatEnabled()) return;
  const token = "plays:league";
  const pending = games.filter((game) => game.season >= 2025 && !readSettledGame(game.id));
  if (!pending.length || warmSet().has(token)) return;
  warmSet().add(token);
  // League-wide parsing is opportunistic; it is not tracked so it never holds a function open.
  void withGoatPriority("background", async () => {
    try {
      for (const game of pending) {
        await hydrateParsedGames([game.id]);
        if (readSettledGame(game.id)) continue;
        await parseAndStore(game);
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
    } finally {
      warmSet().delete(token);
    }
  });
}

/** Parse the next missing games during this request so a cold instance still advances. */
export async function advancePlayWarm(games: Array<{ id: number; homeId: number; awayId: number; season: number }>, budgetMs = 9000): Promise<void> {
  if (!goatEnabled()) return;
  await hydrateParsedGames(games.map((game) => game.id));
  const started = Date.now();
  for (const game of games) {
    if (game.season < 2025 || readSettledGame(game.id)) continue;
    if (Date.now() - started > budgetMs) break;
    await parseFinishedGame(game);
  }
}

export function collectParsed(gameIds: number[]): ParsedGame[] {
  return gameIds.map((id) => readParsedGame(id)).filter((game): game is ParsedGame => Boolean(game));
}
