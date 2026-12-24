import { cacheFresh, cacheGet, cacheHydrate, cacheHydrateMany, cachePeek, cacheSet, cacheSetAndWait, dedupe, TTL } from "./cache";
import { buildNbaRows, MIN_LEAGUE_POOL, recomputeNbaPercentiles } from "./metrics";
import {
  fetchGoatActivePlayers,
  fetchGoatPlayersByIds,
  fetchGoatSeasonAverages,
  fetchGoatStandings,
  fetchGoatStatsWindow,
  fetchGoatTeamGames,
  fetchGoatTeamSeasonAverages,
  fetchGoatTeams,
  fetchGoatLineupStatsSeason,
  goatEnabled,
  goatFailureMessage,
  lastGoatFailure,
  probeGoatSeason,
  withGoatPriority,
} from "./nba-goat";
import {
  asPercentPoints,
  bagOf,
  etToday,
  hasRealPlayerName,
  livePlayerId,
  mapSeasonLine,
  normalizePos,
  num,
  parseLivePlayerId,
  per36,
  shiftDate,
  teamRate,
  type SeasonAverageRow,
  type StatBag,
} from "./nba-goat-map";
import { namedPlayers, rememberRecentTeam, resolveCurrentTeam, type TeamStamp } from "./nba-roster";
import { isNbaMatchup, isNbaTeamAbbr, isNbaTeamId, isNbaTeamRow } from "./nba-teams";
import { applyDtovInfluence, turnoverRatePct } from "./dtov";
import { leagueAverage, rankTeamPower, type TeamPower } from "./nba-power";
import { cachedUpdatedAt, kickFreshness, markUpdated } from "./nba-refresh";
import { NBA_QUERY_FIRST_SEASON, nbaLatestSeason, nbaSeasonYears, seasonAfterEmptyCheck, type SeasonSplit } from "./season";
import type { AnalyticsPayload, NbaRaw, PlayerRow } from "./types";
import type { LineupPlayer } from "./nba-lineup-rosters";

type LiveTeam = {
  id: number;
  abbr: string;
  city: string;
  name: string;
  fullName: string;
  conference: string;
};

type ActivePlayer = {
  id: number;
  first_name?: string;
  last_name?: string;
  position?: string;
  team?: { id?: number; abbreviation?: string; full_name?: string };
};

type StatGameRow = {
  player?: { id?: number; first_name?: string; last_name?: string; position?: string };
  player_id?: number;
  team?: { abbreviation?: string; full_name?: string };
  game?: { date?: string };
  date?: string;
};

type TeamAverageRow = {
  team?: { id?: number; abbreviation?: string; full_name?: string; conference?: string };
  stats?: StatBag;
};

type StandingRow = {
  team?: { abbreviation?: string };
  wins?: number;
  losses?: number;
};

type LineupStatRow = {
  game_id?: number;
  team_id?: number;
  player_ids?: number[];
  stats?: StatBag;
};

type GameRow = {
  id?: number;
  date?: string;
  status?: string;
  status_state?: string;
  postseason?: boolean;
  home_team?: { id?: number; abbreviation?: string };
  visitor_team?: { id?: number; abbreviation?: string };
  home_team_id?: number;
  visitor_team_id?: number;
};

export type LiveStint = {
  players: string[];
  names: string[];
  poss: number;
  min: number;
  off: number;
  def: number;
  net: number;
  pace: number;
  ts: number;
  efg: number;
  oTov: number;
  oOreb: number;
  dreb: number;
  home: boolean;
  opponent: "top" | "middle" | "bottom" | "unknown";
  gameId: number;
  dEfg?: number;
  dTov?: number;
  oFtr?: number;
  dFtr?: number;
  oppTs?: number;
  oppFgm?: number;
  oppFga?: number;
  oppFg3m?: number;
  oppFg3a?: number;
  oppFtm?: number;
  oppFta?: number;
  oppPts?: number;
  passTov?: number;
  sTov?: number;
  ofd?: number;
  ownMiss?: number;
  teamMiss?: number;
  garbagePoss?: number;
  clutchPoss?: number;
  playPoss?: number;
};

function extrasFromBags(
  line: { min: number },
  bags: {
    advanced?: StatBag;
    passing?: StatBag;
    hustle?: StatBag;
    defense?: StatBag;
    rim?: StatBag;
    possessions?: StatBag;
    usage?: StatBag;
    playtypes?: Record<string, StatBag>;
  },
  league: { off?: number; def?: number; ts?: number },
): Record<string, number> {
  const extras: Record<string, number> = {};
  const adv = bags.advanced ?? {};
  const off = num(adv, "off_rating", "offensive_rating");
  const def = num(adv, "def_rating", "defensive_rating");
  const net = num(adv, "net_rating");
  if (off != null) extras.boxOff = off;
  if (def != null) extras.boxDef = def;
  if (net != null) extras.boxNet = net;
  void league.off;
  void league.def;
  const dreb = num(adv, "dreb_pct", "defensive_rebound_percentage");
  const oreb = num(adv, "oreb_pct", "offensive_rebound_percentage");
  if (dreb != null) extras.drbPct = Math.abs(dreb) <= 1.5 ? dreb : dreb / 100;
  if (oreb != null) extras.orebPct = Math.abs(oreb) <= 1.5 ? oreb : oreb / 100;
  const timeOfPoss = num(bags.possessions ?? {}, "time_of_poss", "time_of_possession");
  // time_of_poss is minutes of possession per game, so the on-ball share is that over minutes played.
  if (timeOfPoss != null && line.min > 0) {
    const share = timeOfPoss / line.min;
    if (share >= 0 && share <= 1) extras.onBall = share;
  }
  const usage = num(bags.usage ?? {}, "usg_pct", "usage_pct", "usage_percentage") ?? num(adv, "usg_pct", "usage_pct", "usage_percentage");
  if (usage != null) extras.usgPct = Math.abs(usage) <= 1.5 ? usage : usage / 100;
  const astPct = num(bags.usage ?? {}, "ast_pct", "assist_percentage") ?? num(adv, "ast_pct", "assist_percentage");
  if (astPct != null) extras.astPct = Math.abs(astPct) <= 1.5 ? astPct : astPct / 100;
  const potential = num(bags.passing ?? {}, "potential_ast", "potential_assists");
  const pot36 = per36(potential, line.min);
  if (pot36 != null) extras.potAst36 = pot36;
  if (potential != null && line.min > 0) extras.pa1m = potential / line.min;
  const defl = per36(num(bags.hustle ?? {}, "deflections"), line.min);
  if (defl != null) extras.defl36 = defl;
  const loose = per36(num(bags.hustle ?? {}, "loose_balls_recovered_total", "loose_balls_recovered"), line.min);
  if (loose != null) extras.lballs36 = loose;
  const defended = per36(num(bags.defense ?? {}, "d_fga"), line.min);
  if (defended != null) extras.dfga36 = defended;
  const dfg = num(bags.defense ?? {}, "pct_plusminus", "plusminus");
  if (dfg != null) extras.dfgDiff = Math.abs(dfg) <= 1.5 ? dfg : dfg / 100;
  const rimDiff = num(bags.rim ?? {}, "plusminus", "pct_plusminus");
  if (rimDiff != null) extras.rimDiff = Math.abs(rimDiff) <= 1.5 ? rimDiff : rimDiff / 100;
  const rimFga = per36(num(bags.rim ?? {}, "fga_lt_06"), line.min);
  if (rimFga != null) extras.rimDfga36 = rimFga;
  const play = bags.playtypes ?? {};
  const freq = (keys: string[]) => {
    const values = keys.map((key) => num(play[key] ?? {}, "poss_pct", "freq", "frequency")).filter((value): value is number => value != null);
    if (!values.length) return undefined;
    const sum = values.reduce((total, value) => total + (Math.abs(value) <= 1.5 ? value : value / 100), 0);
    return sum;
  };
  const creation = freq(["isolation", "prballhandler"]);
  const spacing = freq(["spotup"]);
  const transition = freq(["transition"]);
  const finishing = freq(["cut", "prrollman", "offrebound"]);
  if (creation != null) extras.creationFreq = creation;
  if (spacing != null) extras.spacingFreq = spacing;
  if (transition != null) extras.transitionFreq = transition;
  if (finishing != null) extras.finishingFreq = finishing;
  const playTs = (key: string) => {
    const bag = play[key] ?? {};
    const ts = num(bag, "ts_pct", "efg_pct");
    if (ts == null || league.ts == null) return undefined;
    const rate = Math.abs(ts) <= 1.5 ? ts : ts / 100;
    return rate - league.ts;
  };
  /** Shooting across several play types, weighted by how often each one is used. */
  const groupTs = (keys: string[]) => {
    let total = 0;
    let weight = 0;
    let fallback: number | undefined;
    for (const key of keys) {
      const rel = playTs(key);
      if (rel == null) continue;
      fallback ??= rel;
      const share = num(play[key] ?? {}, "poss_pct", "freq", "frequency");
      if (share == null || share <= 0) continue;
      const w = Math.abs(share) <= 1.5 ? share : share / 100;
      total += rel * w;
      weight += w;
    }
    return weight > 0 ? total / weight : fallback;
  };
  const creationRts = groupTs(["isolation", "prballhandler"]);
  const spacingRts = playTs("spotup");
  const transitionRts = playTs("transition");
  const finishingRts = groupTs(["cut", "prrollman", "offrebound"]);
  if (creationRts != null) extras.creationRts = creationRts;
  if (spacingRts != null) extras.spacingRts = spacingRts;
  if (transitionRts != null) extras.transitionRts = transitionRts;
  if (finishingRts != null) extras.finishingRts = finishingRts;
  return extras;
}

function indexByPlayer(rows: unknown[] | null): Map<number, StatBag> {
  const map = new Map<number, StatBag>();
  for (const row of rows ?? []) {
    const item = row as SeasonAverageRow;
    const id = item.player?.id ?? item.player_id;
    if (!id) continue;
    map.set(id, bagOf(item));
  }
  return map;
}

export async function liveClubAbbr(teamId: number): Promise<string | null> {
  const teams = await liveTeams();
  return teams.find((team) => team.id === teamId)?.abbr ?? null;
}

async function liveTeams(): Promise<LiveTeam[]> {
  await cacheHydrate("live:teams");
  const cached = cacheGet<LiveTeam[]>("live:teams");
  if (cached) return cached.filter((team) => isNbaTeamRow(team));
  const rows = (await fetchGoatTeams()) as Array<{
    id: number;
    abbreviation?: string;
    city?: string;
    name?: string;
    full_name?: string;
    conference?: string;
  }> | null;
  const teams = (rows ?? [])
    .filter((team) => isNbaTeamRow(team) && team.abbreviation && team.conference)
    .map((team) => ({
      id: team.id,
      abbr: team.abbreviation ?? "",
      city: team.city ?? "",
      name: team.name ?? "",
      fullName: team.full_name ?? "",
      conference: team.conference ?? "",
    }));
  if (teams.length) cacheSet("live:teams", teams, TTL.directory);
  return teams;
}

function rememberPlayers(rows: ActivePlayer[]): void {
  if (!rows.length) return;
  const map = new Map(cachePeek<Array<[number, ActivePlayer]>>("live:players") ?? []);
  for (const player of rows) {
    if (!player.id) continue;
    const previous = map.get(player.id);
    map.set(player.id, {
      id: player.id,
      first_name: player.first_name || previous?.first_name,
      last_name: player.last_name || previous?.last_name,
      position: player.position || previous?.position,
      team: player.team ?? previous?.team,
    });
  }
  cacheSet("live:players", [...map.entries()], TTL.directory);
}

async function activeIndex(): Promise<Map<number, ActivePlayer>> {
  await cacheHydrate("live:active");
  const cached = cacheGet<Array<[number, ActivePlayer]>>("live:active");
  if (cached) return new Map(cached);
  const rows = ((await fetchGoatActivePlayers()) ?? []) as ActivePlayer[];
  const map = new Map<number, ActivePlayer>();
  for (const player of rows) {
    if (!player.id) continue;
    if (player.team?.id != null && !isNbaTeamId(player.team.id)) continue;
    if (player.team?.abbreviation && !isNbaTeamAbbr(player.team.abbreviation)) continue;
    map.set(player.id, player);
  }
  if (map.size) {
    cacheSet("live:active", [...map.entries()], TTL.directory);
    rememberPlayers(rows);
  }
  return map;
}

async function playerDirectory(ids: number[]): Promise<Map<number, ActivePlayer>> {
  const active = await activeIndex();
  await cacheHydrate("live:players");
  const map = new Map(cachePeek<Array<[number, ActivePlayer]>>("live:players") ?? []);
  for (const [id, player] of active) map.set(id, player);
  const missing = [...new Set(ids.filter((id) => {
    const person = map.get(id);
    const name = `${person?.first_name ?? ""} ${person?.last_name ?? ""}`.trim();
    return !hasRealPlayerName(name);
  }))];
  if (missing.length) {
    const fetched = ((await fetchGoatPlayersByIds(missing)) ?? []) as ActivePlayer[];
    rememberPlayers(fetched);
    for (const player of fetched) {
      if (player.id) map.set(player.id, player);
    }
  }
  return map;
}

async function resolveLiveSeason(): Promise<number> {
  const latest = nbaLatestSeason();
  await cacheHydrate("live:active-season");
  const cached = cacheGet<number>("live:active-season");
  if (cached && cached >= latest) return cached;
  return dedupe("live:active-season", async () => {
    const again = cacheGet<number>("live:active-season");
    if (again && again >= latest) return again;
    const latestState = await probeGoatSeason(latest);
    if (latestState !== "no") {
      if (latestState === "yes") cacheSet("live:active-season", latest, TTL.averages);
      return latest;
    }
    const previous = seasonAfterEmptyCheck(latest, latestState);
    const previousState = await probeGoatSeason(previous);
    const season = previousState === "yes" ? previous : latest;
    if (previousState === "yes") cacheSet("live:active-season", season, TTL.averages);
    return season;
  });
}

async function recentTeamIndex(season: number): Promise<Map<number, TeamStamp>> {
  const key = `live:recent-teams:${season}`;
  await cacheHydrate(key);
  const cached = cacheGet<Array<[number, TeamStamp]>>(key);
  if (cached) return new Map(cached);
  return dedupe(key, async () => {
    const end = etToday();
    const start = shiftDate(end, -10);
    const rows = ((await fetchGoatStatsWindow(season, start, end)) ?? []) as StatGameRow[];
    const map = new Map<number, TeamStamp>();
    const people: ActivePlayer[] = [];
    for (const row of rows) {
      const id = row.player?.id ?? row.player_id;
      if (!id) continue;
      if (!isNbaTeamAbbr(row.team?.abbreviation)) continue;
      if (row.player) people.push({ id, first_name: row.player.first_name, last_name: row.player.last_name, position: row.player.position });
      rememberRecentTeam(map, id, row.team?.abbreviation, row.team?.full_name, row.game?.date ?? row.date);
    }
    rememberPlayers(people);
    if (map.size) cacheSet(key, [...map.entries()], TTL.averages);
    return map;
  });
}

async function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<T>((resolve) => {
        timer = setTimeout(() => resolve(fallback), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function authFailed(): boolean {
  const status = lastGoatFailure()?.status;
  return status === 401 || status === 403;
}

async function baseRowsFor(season: number, split: SeasonSplit): Promise<{ season: number; rows: SeasonAverageRow[] } | null> {
  const candidate = season >= nbaLatestSeason() ? await resolveLiveSeason() : season;
  const rows = await fetchGoatSeasonAverages(
    candidate,
    split,
    "general",
    "base",
    undefined,
    candidate < nbaLatestSeason() ? TTL.career : TTL.averages,
  );
  if (authFailed()) return null;
  if (rows?.length) return { season: candidate, rows: rows as SeasonAverageRow[] };
  if (split === "ps" && rows && !rows.length) return { season: candidate, rows: [] };
  if (rows && candidate >= nbaLatestSeason() && split !== "ps") {
    const previous = candidate - 1;
    const previousRows = await fetchGoatSeasonAverages(previous, split, "general", "base", undefined, TTL.career);
    if (previousRows?.length) {
      cacheSet("live:active-season", previous, TTL.averages);
      return { season: previous, rows: previousRows as SeasonAverageRow[] };
    }
  }
  return null;
}

function applyIdentity(
  mapped: NonNullable<ReturnType<typeof mapSeasonLine>>,
  directory: Map<number, ActivePlayer>,
  recent: Map<number, TeamStamp> | null,
  currentSeason: boolean,
): void {
  const person = directory.get(mapped.playerId);
  if (!hasRealPlayerName(mapped.name) && person) {
    mapped.name = `${person.first_name ?? ""} ${person.last_name ?? ""}`.trim();
  }
  if (mapped.pos === "—" && person?.position) mapped.pos = normalizePos(person.position);
  if (!currentSeason) {
    if (!mapped.team || mapped.team === "—") {
      mapped.team = "—";
      mapped.teamName = "—";
    }
    return;
  }
  const stamp = recent?.get(mapped.playerId);
  const club = resolveCurrentTeam({
    recentTeam: stamp?.team,
    recentTeamName: stamp?.teamName,
    seasonTeam: mapped.team,
    seasonTeamName: mapped.teamName,
    activeTeam: person?.team?.abbreviation,
    activeTeamName: person?.team?.full_name,
    currentMinutes: mapped.min,
  });
  mapped.team = club.team;
  mapped.teamName = club.teamName;
}

async function buildCoreDesk(season: number, split: SeasonSplit, rows: SeasonAverageRow[]): Promise<AnalyticsPayload | null> {
  const currentSeason = season >= (cacheGet<number>("live:active-season") ?? nbaLatestSeason());
  const active = currentSeason ? await activeIndex() : new Map<number, ActivePlayer>();
  const ids = [
    ...rows.map((row) => row.player?.id ?? row.player_id).filter((id): id is number => Boolean(id)),
    ...active.keys(),
  ];
  const [advanced, directory, recent] = await Promise.all([
    fetchGoatSeasonAverages(season, split, "general", "advanced"),
    playerDirectory(ids),
    currentSeason && split === "rs" ? recentTeamIndex(season) : Promise.resolve(null),
  ]);
  const advMap = indexByPlayer(advanced);
  const raw: NbaRaw[] = [];
  const extras: Record<string, Record<string, number>> = {};
  for (const row of rows) {
    if (row.team?.id != null && !isNbaTeamId(row.team.id)) continue;
    const mapped = mapSeasonLine(row);
    if (!mapped) continue;
    applyIdentity(mapped, directory, recent, currentSeason);
    if (!hasRealPlayerName(mapped.name)) continue;
    // Past-season rows often carry no club. Keep them with a dash rather than dropping the whole season;
    // only a club that is named and is not an NBA club rules a row out.
    if (!isNbaTeamAbbr(mapped.team) && (currentSeason || mapped.team !== "—")) continue;
    raw.push(mapped);
  }
  if (!raw.length) return null;
  const builtPreview = buildNbaRows(raw, `${season}:${split}`, { live: true });
  for (const line of raw) {
    const playerIdNum = parseLivePlayerId(line.id);
    if (!playerIdNum) continue;
    extras[line.id] = extrasFromBags(
      line,
      { advanced: advMap.get(playerIdNum) },
      { ts: builtPreview.league.ts },
    );
  }
  const built = buildNbaRows(raw, `${season}:${split}`, { live: true, extras });
  const cachedSeasons = cachePeek<Array<[string, number[]]>>(`live:seasons:${split}`);
  const seasonMap = cachedSeasons ? new Map(cachedSeasons) : null;
  const players = namedPlayers(built.players.map((player) => ({
    ...player,
    appeared: true,
    seasons: seasonMap?.get(player.id) ?? [season],
  })));
  if (currentSeason) {
    const seen = new Set(players.map((player) => player.id));
    for (const person of active.values()) {
      const id = livePlayerId(person.id);
      if (seen.has(id)) continue;
      const known = directory.get(person.id) ?? person;
      const name = `${known.first_name ?? ""} ${known.last_name ?? ""}`.trim();
      if (!hasRealPlayerName(name)) continue;
      const stamp = recent?.get(person.id);
      const club = resolveCurrentTeam({
        recentTeam: stamp?.team,
        recentTeamName: stamp?.teamName,
        activeTeam: known.team?.abbreviation ?? person.team?.abbreviation,
        activeTeamName: known.team?.full_name ?? person.team?.full_name,
        currentMinutes: 0,
      });
      if (!isNbaTeamAbbr(club.team)) continue;
      players.push({
        id,
        name,
        team: club.team,
        teamName: club.teamName,
        pos: normalizePos(known.position ?? person.position),
        values: {},
        percentiles: {},
        positionalPercentiles: {},
        appeared: false,
        seasons: seasonMap?.get(id) ?? [season],
      });
      seen.add(id);
    }
  }
  if (!cachedUpdatedAt()) markUpdated();
  return {
    sport: "nba",
    mode: "live",
    modeLabel: `Live ${season}-${String(season + 1).slice(2)}`,
    note: "Live BALLDONTLIE GOAT season averages. Rate stats are computed by Pace & Pitch from those fields. Tracking figures appear only when GOAT returns them.",
    seasonLabel: `${season}-${String(season + 1).slice(2)} NBA season`,
    season,
    split,
    metrics: [],
    rateMetrics: [],
    queryMetrics: [],
    players,
    league: built.league,
    updatedAt: cachedUpdatedAt() || new Date().toISOString(),
  };
}

function hydrateDesk(season: number, split: SeasonSplit): Promise<void> {
  return dedupe(`desk-extra:${season}:${split}`, async () => {
    const key = `desk:${season}:${split}`;
    if (!cachePeek<AnalyticsPayload>(key)?.players.length) return;
    const [usage, passing, hustle, defense, rim, possessions, isolation, spotup, transition, cut, roll, ballhandler, putback] = await Promise.all([
      fetchGoatSeasonAverages(season, split, "general", "usage"),
      fetchGoatSeasonAverages(season, split, "tracking", "passing"),
      fetchGoatSeasonAverages(season, split, "hustle"),
      fetchGoatSeasonAverages(season, split, "defense", "overall"),
      fetchGoatSeasonAverages(season, split, "defense", "less_than_6ft"),
      fetchGoatSeasonAverages(season, split, "tracking", "possessions"),
      fetchGoatSeasonAverages(season, split, "playtype", "isolation"),
      fetchGoatSeasonAverages(season, split, "playtype", "spotup"),
      fetchGoatSeasonAverages(season, split, "playtype", "transition"),
      fetchGoatSeasonAverages(season, split, "playtype", "cut"),
      fetchGoatSeasonAverages(season, split, "playtype", "prrollman"),
      fetchGoatSeasonAverages(season, split, "playtype", "prballhandler"),
      fetchGoatSeasonAverages(season, split, "playtype", "offrebound"),
    ]);
    const maps = {
      usage: indexByPlayer(usage),
      passing: indexByPlayer(passing),
      hustle: indexByPlayer(hustle),
      defense: indexByPlayer(defense),
      rim: indexByPlayer(rim),
      possessions: indexByPlayer(possessions),
      isolation: indexByPlayer(isolation),
      spotup: indexByPlayer(spotup),
      transition: indexByPlayer(transition),
      cut: indexByPlayer(cut),
      roll: indexByPlayer(roll),
      ballhandler: indexByPlayer(ballhandler),
      putback: indexByPlayer(putback),
    };
    const base = await fetchGoatSeasonAverages(season, split, "general", "base");
    const playTypes = [isolation, spotup, transition, cut, roll, ballhandler, putback];
    const playTypesReady = playTypes.every((rows) => rows != null);
    const complete = playTypesReady && [usage, passing, hustle, defense, rim, possessions, base].every((rows) => rows != null);
    // The fetches above take a while. Add to the board as it is now, not as it was when they started.
    const current = cachePeek<AnalyticsPayload>(key);
    if (!current?.players.length) return;
    const minutes = new Map<number, number>();
    for (const row of (base ?? []) as SeasonAverageRow[]) {
      const mapped = mapSeasonLine(row);
      if (mapped) minutes.set(mapped.playerId, mapped.min);
    }
    const players = current.players.map((player) => {
      const id = parseLivePlayerId(player.id);
      if (!id) return player;
      const extra = extrasFromBags(
        { min: minutes.get(id) ?? player.values.min ?? 0 },
        {
          usage: maps.usage.get(id),
          passing: maps.passing.get(id),
          hustle: maps.hustle.get(id),
          defense: maps.defense.get(id),
          rim: maps.rim.get(id),
          possessions: maps.possessions.get(id),
          // A combined play-type figure with one type missing would be wrong, so wait for all of them.
          playtypes: !playTypesReady ? undefined : {
            isolation: maps.isolation.get(id) ?? {},
            spotup: maps.spotup.get(id) ?? {},
            transition: maps.transition.get(id) ?? {},
            cut: maps.cut.get(id) ?? {},
            prrollman: maps.roll.get(id) ?? {},
            prballhandler: maps.ballhandler.get(id) ?? {},
            offrebound: maps.putback.get(id) ?? {},
          },
        },
        { ts: current.league.ts },
      );
      if (playTypesReady) extra.ptv = PLAYTYPE_VERSION;
      return { ...player, values: { ...player.values, ...extra } };
    });
    recomputeNbaPercentiles(players);
    await cacheSetAndWait(key, { ...current, players }, TTL.averages);
    // Only a full pass counts as done. After a partial one, the next scheduled run fetches the rest.
    if (complete) await cacheSetAndWait(`desk-tracking-at:${season}:${split}`, Date.now(), TTL.averages);
    else console.error(`[balldontlie] tracking figures for ${season} ${split} are incomplete, will retry`);
  }).catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "hydrate failed";
    console.error(`[balldontlie] desk hydrate ${message}`);
  });
}

/** Bumped when play-type figures are built differently, so stored players get rebuilt. */
export const PLAYTYPE_VERSION = 3;
const PLAYTYPE_KEYS = ["creationFreq", "spacingFreq", "transitionFreq", "finishingFreq", "creationRts", "spacingRts", "transitionRts", "finishingRts"];
const DEFENSE_KEYS = ["dfga36", "dfgDiff", "rimDfga36", "rimDiff"];

function hasAny(player: PlayerRow, keys: string[]): boolean {
  return keys.some((key) => player.values[key] != null && Number.isFinite(player.values[key]));
}

/** Enough of the league has contest figures for one player to be ranked against it. */
export function defensePoolReady(desk: AnalyticsPayload | null | undefined): boolean {
  return Boolean(desk?.players.some((player) => player.percentiles.dfga36 != null));
}

async function ensureContestingPool(season: number, split: SeasonSplit, deskKey: string): Promise<void> {
  const desk = cachePeek<AnalyticsPayload>(deskKey);
  if (!desk?.players.length) return;
  if (defensePoolReady(desk)) return;
  const [defense, rim] = await Promise.all([
    fetchGoatSeasonAverages(season, split, "defense", "overall"),
    fetchGoatSeasonAverages(season, split, "defense", "less_than_6ft"),
  ]);
  if (!defense?.length && !rim?.length) return;
  const defenseMap = indexByPlayer(defense);
  const rimMap = indexByPlayer(rim);
  const players = desk.players.map((player) => {
    const id = parseLivePlayerId(player.id);
    if (!id) return player;
    const extra = extrasFromBags(
      { min: player.values.min ?? 0 },
      { defense: defenseMap.get(id), rim: rimMap.get(id) },
      { ts: desk.league.ts },
    );
    return { ...player, values: { ...player.values, ...extra } };
  });
  recomputeNbaPercentiles(players);
  await cacheSetAndWait(deskKey, { ...desk, players }, TTL.averages);
  await cacheSetAndWait(`meta:counts:${season}:${split}`, {
    players: players.length,
    contesting: players.filter((player) => Number.isFinite(player.values.dfga36)).length,
  }, TTL.averages);
}

/** Fetch this player's play-type and defense rows now, ahead of the background desk hydrate. */
export async function ensurePlayerSplits(season: number, split: SeasonSplit, playerId: string): Promise<AnalyticsPayload["splitsStatus"]> {
  const numeric = parseLivePlayerId(playerId);
  if (!numeric || !goatEnabled()) return "unavailable";
  const deskKey = `desk:${season}:${split}`;
  const marker = `player-splits:${season}:${split}:${playerId}`;
  await cacheHydrate(marker);
  await cacheHydrate(deskKey);
  const marked = cachePeek<"ready" | "unavailable">(marker);
  const desk = cachePeek<AnalyticsPayload>(deskKey);
  const current = desk?.players.find((player) => player.id === playerId);
  if (desk) await ensureContestingPool(season, split, deskKey);
  const pooled = cachePeek<AnalyticsPayload>(deskKey);
  const pooledPlayer = pooled?.players.find((player) => player.id === playerId);
  const current_ = (row?: PlayerRow) => row?.values.ptv === PLAYTYPE_VERSION;
  if (pooledPlayer && current_(pooledPlayer) && hasAny(pooledPlayer, PLAYTYPE_KEYS) && hasAny(pooledPlayer, DEFENSE_KEYS) && defensePoolReady(pooled)) {
    return "ready";
  }
  if (current && current_(current) && hasAny(current, PLAYTYPE_KEYS) && hasAny(current, DEFENSE_KEYS) && defensePoolReady(desk)) {
    return "ready";
  }
  if (marked === "unavailable" && current_(current) && current && !hasAny(current, PLAYTYPE_KEYS) && !hasAny(current, DEFENSE_KEYS)) return "unavailable";

  const fetched = await dedupe(marker, () => withGoatPriority("core", async () => {
    const ids = [numeric];
    const [defense, rim, isolation, spotup, transition, cut, roll, ballhandler, putback, usage, passing, hustle, possessions] = await Promise.all([
      fetchGoatSeasonAverages(season, split, "defense", "overall", ids),
      fetchGoatSeasonAverages(season, split, "defense", "less_than_6ft", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "isolation", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "spotup", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "transition", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "cut", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "prrollman", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "prballhandler", ids),
      fetchGoatSeasonAverages(season, split, "playtype", "offrebound", ids),
      fetchGoatSeasonAverages(season, split, "general", "usage", ids),
      fetchGoatSeasonAverages(season, split, "tracking", "passing", ids),
      fetchGoatSeasonAverages(season, split, "hustle", undefined, ids),
      fetchGoatSeasonAverages(season, split, "tracking", "possessions", ids),
    ]);
    if ([defense, rim, isolation, spotup, transition, cut, roll, ballhandler].some((rows) => rows == null)) return null;
    return {
      defense, rim, isolation, spotup, transition, cut, roll, ballhandler,
      putback: putback ?? [], usage: usage ?? [], passing: passing ?? [], hustle: hustle ?? [], possessions: possessions ?? [],
    };
  }));
  if (!fetched) return "warming";

  const latest = cachePeek<AnalyticsPayload>(deskKey);
  const player = latest?.players.find((row) => row.id === playerId);
  if (!latest || !player) return "warming";
  const extra = extrasFromBags(
    { min: player.values.min ?? 0 },
    {
      defense: indexByPlayer(fetched.defense).get(numeric),
      rim: indexByPlayer(fetched.rim).get(numeric),
      usage: indexByPlayer(fetched.usage).get(numeric),
      passing: indexByPlayer(fetched.passing).get(numeric),
      hustle: indexByPlayer(fetched.hustle).get(numeric),
      possessions: indexByPlayer(fetched.possessions).get(numeric),
      playtypes: {
        isolation: indexByPlayer(fetched.isolation).get(numeric) ?? {},
        spotup: indexByPlayer(fetched.spotup).get(numeric) ?? {},
        transition: indexByPlayer(fetched.transition).get(numeric) ?? {},
        cut: indexByPlayer(fetched.cut).get(numeric) ?? {},
        prrollman: indexByPlayer(fetched.roll).get(numeric) ?? {},
        prballhandler: indexByPlayer(fetched.ballhandler).get(numeric) ?? {},
        offrebound: indexByPlayer(fetched.putback).get(numeric) ?? {},
      },
    },
    { ts: latest.league.ts },
  );
  extra.ptv = PLAYTYPE_VERSION;
  const players = latest.players.map((row) => row.id === playerId ? { ...row, values: { ...row.values, ...extra } } : row);
  recomputeNbaPercentiles(players);
  await cacheSetAndWait(deskKey, { ...latest, players }, TTL.averages);
  await ensureContestingPool(season, split, deskKey);
  const updated = cachePeek<AnalyticsPayload>(deskKey)?.players.find((row) => row.id === playerId);
  const status = updated && (hasAny(updated, PLAYTYPE_KEYS) || hasAny(updated, DEFENSE_KEYS)) ? "ready" : "unavailable";
  cacheSet(marker, status, TTL.averages);
  return status;
}

export async function loadLiveDesk(season: number, split: SeasonSplit, playerId?: string): Promise<AnalyticsPayload | null> {
  if (!goatEnabled()) return null;
  kickFreshness();
  const key = `desk:${season}:${split}`;
  await cacheHydrate(key);
  if (playerId) await cacheHydrateMany([`live:seasons:${split}`, "live:active", "live:players"]);
  const cached = cachePeek<AnalyticsPayload>(key);
  if (cached && (cached.season == null || cached.season === season) && (cached.players.length || split === "ps")) {
    if (!defensePoolReady(cached) && cached.players.filter((player) => player.values.dfga36 != null).length >= MIN_LEAGUE_POOL * 5) {
      recomputeNbaPercentiles(cached.players);
      await cacheSetAndWait(key, cached, TTL.averages);
    }
    if (!cacheFresh(key)) void dedupe(key, () => refreshDesk(season, split));
    if (!playerId || cached.players.some((player) => player.id === playerId)) {
      return { ...cached, updatedAt: cachedUpdatedAt() || cached.updatedAt };
    }
  }
  const payload = cached && (cached.players.length || split === "ps") && (cached.season == null || cached.season === season)
    ? cached
    : await dedupe(key, () => refreshDesk(season, split));
  if (!payload) return null;
  if (!playerId || payload.players.some((player) => player.id === playerId)) {
    return { ...payload, updatedAt: cachedUpdatedAt() || payload.updatedAt };
  }
  const absent = await absentLivePlayer(playerId, payload.season ?? season, split);
  if (!absent) return { ...payload, updatedAt: cachedUpdatedAt() || payload.updatedAt };
  return { ...payload, players: [...payload.players, absent], updatedAt: cachedUpdatedAt() || payload.updatedAt };
}

function emptySplitDesk(season: number, split: SeasonSplit): AnalyticsPayload {
  return {
    sport: "nba",
    mode: "live",
    modeLabel: `Live ${season}-${String(season + 1).slice(2)}`,
    note: split === "ps" ? "No postseason games are available for this season." : "No games are available for this season.",
    seasonLabel: `${season}-${String(season + 1).slice(2)} NBA season`,
    season,
    split,
    players: [],
    metrics: [],
    rateMetrics: [],
    queryMetrics: [],
    profileMetrics: [],
    league: {},
    updatedAt: new Date().toISOString(),
  };
}

/** Tracking and play-type figures come from a slower second pass. Keep the last ones while the box lines refresh. */
const TRACKING_KEYS = [...PLAYTYPE_KEYS, ...DEFENSE_KEYS, "onBall", "potAst36", "pa1m", "lballs36", "defl36", "ptv"];

export function carryTracking(next: AnalyticsPayload, previous: AnalyticsPayload | null | undefined): AnalyticsPayload {
  if (!previous?.players.length || !next.players.length) return next;
  const before = new Map(previous.players.map((player) => [player.id, player]));
  let carried = false;
  const players = next.players.map((player) => {
    const old = before.get(player.id);
    if (!old) return player;
    const values = { ...player.values };
    for (const key of TRACKING_KEYS) {
      if (values[key] == null && old.values[key] != null) {
        values[key] = old.values[key];
        carried = true;
      }
    }
    return { ...player, values };
  });
  if (!carried) return next;
  recomputeNbaPercentiles(players);
  return { ...next, players };
}

/** Fill tracking and play-type figures for the whole board when they are missing or over an hour old. */
export async function ensureDeskTracking(season: number, split: SeasonSplit): Promise<void> {
  const key = `desk:${season}:${split}`;
  await cacheHydrate(key);
  await cacheHydrate(`desk-tracking-at:${season}:${split}`);
  const desk = cachePeek<AnalyticsPayload>(key);
  if (!desk?.players.length) return;
  const at = cachePeek<number>(`desk-tracking-at:${season}:${split}`) ?? 0;
  const covered = desk.players.filter((player) => player.values.ptv === PLAYTYPE_VERSION).length;
  if (covered >= desk.players.length * 0.5 && Date.now() - at < 60 * 60 * 1000) return;
  await hydrateDesk(season, split);
}

async function refreshDesk(season: number, split: SeasonSplit): Promise<AnalyticsPayload | null> {
  const found = await baseRowsFor(season, split);
  if (!found) return null;
  const built = found.rows.length ? await buildCoreDesk(found.season, split, found.rows) : emptySplitDesk(found.season, split);
  if (!built) return null;
  const payload = carryTracking(built, cachePeek<AnalyticsPayload>(`desk:${found.season}:${split}`));
  await cacheSetAndWait(`desk:${found.season}:${split}`, payload, TTL.averages);
  await cacheSetAndWait(`meta:counts:${found.season}:${split}`, { players: payload.players.length }, TTL.averages);
  if (found.season === season) await cacheSetAndWait(`desk:${season}:${split}`, payload, TTL.averages);
  void hydrateDesk(found.season, split);
  return payload;
}

export function cachedCareerSeasons(playerId: string, split: SeasonSplit): number[] {
  const cached = cachePeek<Array<[string, number[]]>>(`live:seasons:${split}`);
  if (!cached) return [];
  return new Map(cached).get(playerId) ?? [];
}

export async function liveQueryEligibility(): Promise<Set<string>> {
  const season = await resolveLiveSeason();
  const desk = await loadLiveDesk(season, "rs");
  const ids = new Set<string>();
  for (const player of desk?.players ?? []) {
    if (!hasRealPlayerName(player.name) || !isNbaTeamAbbr(player.team)) continue;
    ids.add(player.id);
  }
  return ids;
}

export function peekQueryBoard(season: number, split: SeasonSplit): AnalyticsPayload | null {
  return cachePeek<AnalyticsPayload>(`queryboard:${season}:${split}`) ?? cachePeek<AnalyticsPayload>(`desk:${season}:${split}`) ?? null;
}

export async function hydrateQueryBoards(seasons: number[], split: SeasonSplit): Promise<void> {
  const missing = seasons.filter((season) => !peekQueryBoard(season, split)?.players.length);
  await cacheHydrateMany(missing.map((season) => `queryboard:${season}:${split}`));
}

export async function loadLiveQueryBoard(season: number, split: SeasonSplit): Promise<AnalyticsPayload | null> {
  await hydrateQueryBoards([season], split);
  const cached = peekQueryBoard(season, split);
  if (cached?.players.length) return cached;
  if (season >= nbaLatestSeason()) return loadLiveDesk(season, split);
  return dedupe(`queryboard:${season}:${split}`, async () => {
    const again = peekQueryBoard(season, split);
    if (again?.players.length) return again;
    const rows = await fetchGoatSeasonAverages(season, split, "general", "base", undefined, TTL.career);
    if (!rows?.length) return null;
    const ids = (rows as SeasonAverageRow[]).map((row) => row.player?.id ?? row.player_id).filter((id): id is number => Boolean(id));
    const directory = await playerDirectory(ids);
    const raw: NbaRaw[] = [];
    for (const row of rows as SeasonAverageRow[]) {
      const mapped = mapSeasonLine(row);
      if (!mapped) continue;
      applyIdentity(mapped, directory, null, false);
      if (!hasRealPlayerName(mapped.name)) continue;
      // Past-season rows often carry no club. Only a named club outside the NBA rules a row out.
      if (!isNbaTeamAbbr(mapped.team) && mapped.team !== "—") continue;
      raw.push(mapped);
    }
    if (!raw.length) return null;
    const built = buildNbaRows(raw, `${season}:${split}`, { live: true });
    const payload: AnalyticsPayload = {
      sport: "nba",
      mode: "live",
      modeLabel: `Live ${season}-${String(season + 1).slice(2)}`,
      note: "Live BALLDONTLIE GOAT season averages.",
      seasonLabel: `${season}-${String(season + 1).slice(2)} NBA season`,
      season,
      split,
      metrics: [],
      rateMetrics: [],
      queryMetrics: [],
      players: namedPlayers(built.players.map((player) => ({ ...player, appeared: true, seasons: cachedCareerSeasons(player.id, split) }))),
      league: built.league,
      updatedAt: new Date().toISOString(),
    };
    cacheSet(`queryboard:${season}:${split}`, payload, TTL.career);
    await rememberCareerSeason(payload, split);
    return payload;
  });
}

async function rememberCareerSeason(board: AnalyticsPayload, split: SeasonSplit): Promise<void> {
  const key = `live:seasons:${split}`;
  await cacheHydrate(key);
  const map = new Map(cachePeek<Array<[string, number[]]>>(key) ?? []);
  const season = board.season;
  if (!season) return;
  for (const player of board.players) {
    const list = map.get(player.id) ?? [];
    if (!list.includes(season)) list.push(season);
    map.set(player.id, list);
  }
  cacheSet(key, [...map.entries()], TTL.career);
}

/**
 * Build past-season boards a few at a time, newest first, and save each one. Player pages list
 * their seasons from these, and the Query Lab reads them. A finished season is only ever built once.
 */
export async function advancePastSeasons(budgetMs: number): Promise<void> {
  if (!goatEnabled()) return;
  const deadline = Date.now() + budgetMs;
  const seasons = nbaSeasonYears(NBA_QUERY_FIRST_SEASON, nbaLatestSeason() - 1).reverse();
  for (const split of ["rs", "ps"] as const) {
    const doneKey = `live:past-boards:${split}`;
    await cacheHydrate(doneKey);
    const done = new Set(cachePeek<number[]>(doneKey) ?? []);
    for (const season of seasons) {
      if (done.has(season)) continue;
      if (Date.now() >= deadline) return;
      const board = await withGoatPriority("background", () => loadLiveQueryBoard(season, split));
      if (!board?.players.length) continue;
      await rememberCareerSeason(board, split);
      done.add(season);
      await cacheSetAndWait(doneKey, [...done], TTL.career);
    }
  }
}

function cachedDirectoryPerson(playerId: number): ActivePlayer | undefined {
  const active = cachePeek<Array<[number, ActivePlayer]>>("live:active");
  const fromActive = active?.find(([id]) => id === playerId)?.[1];
  if (fromActive) return fromActive;
  const players = cachePeek<Array<[number, ActivePlayer]>>("live:players");
  return players?.find(([id]) => id === playerId)?.[1];
}

export async function livePlayerKnown(id: string): Promise<boolean> {
  const numeric = parseLivePlayerId(id);
  if (!numeric) return false;
  await cacheHydrate("live:active");
  await cacheHydrate("live:players");
  if (cachedKnownLivePlayer(id, numeric)) return true;
  const active = await activeIndex();
  if (!active.size) return true;
  return active.has(numeric);
}

function cachedKnownLivePlayer(id: string, playerId: number): boolean {
  if (cachedDirectoryPerson(playerId)) return true;
  for (const split of ["rs", "ps"] as const) {
    const seasons = cachePeek<Array<[string, number[]]>>(`live:seasons:${split}`);
    if (seasons?.some(([player, years]) => player === id && years.length > 0)) return true;
  }
  const latest = nbaLatestSeason();
  for (let season = 1996; season <= latest; season += 1) {
    for (const split of ["rs", "ps"] as const) {
      const desk = cachePeek<AnalyticsPayload>(`desk:${season}:${split}`);
      if (desk?.players.some((player) => player.id === id)) return true;
      const board = cachePeek<AnalyticsPayload>(`queryboard:${season}:${split}`);
      if (board?.players.some((player) => player.id === id)) return true;
    }
  }
  return false;
}

async function absentLivePlayer(id: string, season: number, split: SeasonSplit): Promise<PlayerRow | null> {
  const playerId = parseLivePlayerId(id);
  if (!playerId) return null;
  // Unknown ids must not open a paid player lookup. Only ids already in the cached NBA set can be filled in.
  if (!cachedKnownLivePlayer(id, playerId)) return null;
  const cachedSeasons = cachePeek<Array<[string, number[]]>>(`live:seasons:${split}`) ?? cachePeek<Array<[string, number[]]>>("live:seasons:rs");
  const seasons = cachedSeasons ? (new Map(cachedSeasons).get(id) ?? []) : [];
  const person = cachedDirectoryPerson(playerId);
  const name = person ? `${person.first_name ?? ""} ${person.last_name ?? ""}`.trim() : "";
  if (!hasRealPlayerName(name)) return null;
  if (person?.team?.abbreviation && !isNbaTeamAbbr(person.team.abbreviation)) return null;
  const recent = new Map(cachePeek<Array<[number, TeamStamp]>>(`live:recent-teams:${season}`) ?? []);
  const stamp = recent.get(playerId);
  const club = resolveCurrentTeam({
    recentTeam: stamp?.team,
    recentTeamName: stamp?.teamName,
    activeTeam: person?.team?.abbreviation,
    activeTeamName: person?.team?.full_name,
    currentMinutes: 0,
  });
  if (!isNbaTeamAbbr(club.team)) return null;
  return {
    id,
    name,
    team: club.team,
    teamName: club.teamName,
    pos: normalizePos(person?.position),
    values: {},
    percentiles: {},
    positionalPercentiles: {},
    appeared: false,
    seasons: seasons.length ? seasons : [season],
  };
  void split;
}

function teamBag(rows: unknown[] | null, abbr: string): StatBag {
  for (const row of (rows ?? []) as TeamAverageRow[]) {
    if (row.team?.abbreviation === abbr) return bagOf(row);
  }
  return {};
}

function findRim(bag: StatBag): number | undefined {
  const direct = num(bag, "restricted_area_fg_pct", "rim_fg_pct", "less_than_5_ft._fg_pct", "fg_pct_ra");
  if (direct != null) return asPercentPoints(direct);
  for (const [key, value] of Object.entries(bag)) {
    if (!/rim|restricted|less_than_5/i.test(key) || !/pct/i.test(key)) continue;
    if (typeof value === "number") return asPercentPoints(value);
  }
  return undefined;
}

export async function loadLivePower(season = nbaLatestSeason(), split: SeasonSplit = "rs"): Promise<{
  mode: "live";
  modeLabel: string;
  note: string;
  season?: number;
  teams: TeamPower[];
  average: TeamPower;
  updatedAt: string;
} | null> {
  if (!goatEnabled()) return null;
  kickFreshness();
  const key = `power:dtov:${season}:${split}`;
  await cacheHydrate(key);
  const cached = cachePeek<NonNullable<Awaited<ReturnType<typeof loadLivePower>>>>(key);
  const complete = (teams: TeamPower[]) => teams.length === 30 && teams.every((team) =>
    Number.isFinite(team.rim) && Number.isFinite(team.dtov) && Number.isFinite(team.defEfg) && Number.isFinite(team.defTov) && Number.isFinite(team.defFtr),
  );
  if (cached?.teams.length && complete(cached.teams)) {
    if (!cacheFresh(key)) void dedupe(key, () => refreshPower(season, split));
    return { ...cached, updatedAt: cachedUpdatedAt() || cached.updatedAt };
  }
  const refreshed = await dedupe(key, () => refreshPower(season, split));
  if (refreshed?.teams.length) return refreshed;
  return cached?.teams.length ? { ...cached, updatedAt: cachedUpdatedAt() || cached.updatedAt } : null;
}

async function refreshPower(season: number, split: SeasonSplit): Promise<{
  mode: "live";
  modeLabel: string;
  note: string;
  season?: number;
  teams: TeamPower[];
  average: TeamPower;
  updatedAt: string;
} | null> {
  const key = `power:dtov:${season}:${split}`;
  const used = season >= nbaLatestSeason() ? await resolveLiveSeason() : season;
  let active = used;
  let base = await fetchGoatTeamSeasonAverages(active, split, "general", "base");
  if (authFailed()) return null;
  if (base && !base.length && active >= nbaLatestSeason()) {
    active = active - 1;
    base = await fetchGoatTeamSeasonAverages(active, split, "general", "base");
    if (base?.length) cacheSet("live:active-season", active, TTL.averages);
  }
  if (!base?.length) return null;
  const [teams, advanced, standings, opponent, defense, shooting] = await Promise.all([
    liveTeams(),
    fetchGoatTeamSeasonAverages(active, split, "general", "advanced"),
    fetchGoatStandings(active),
    fetchGoatTeamSeasonAverages(active, split, "general", "opponent"),
    fetchGoatTeamSeasonAverages(active, split, "general", "defense"),
    fetchGoatTeamSeasonAverages(active, split, "shooting", "by_zone_opponent"),
  ]);
  if (!teams.length) return null;
  if (!base?.length && !advanced?.length) return null;
  const standingMap = new Map<string, StandingRow>();
  for (const row of (standings ?? []) as StandingRow[]) {
    if (isNbaTeamAbbr(row.team?.abbreviation)) standingMap.set(row.team!.abbreviation!, row);
  }
  const rows: TeamPower[] = [];
  const oppTovPct = new Map<string, number>();
  for (const team of teams) {
    if (!isNbaTeamAbbr(team.abbr)) continue;
    const bag = teamBag(base, team.abbr);
    const adv = teamBag(advanced, team.abbr);
    const opp = teamBag(opponent, team.abbr);
    const against = teamBag(defense, team.abbr);
    const shoot = teamBag(shooting, team.abbr);
    const off = num(adv, "off_rating", "offensive_rating");
    const def = num(adv, "def_rating", "defensive_rating");
    const net = num(adv, "net_rating") ?? (off != null && def != null ? off - def : undefined);
    const pace = num(adv, "pace", "e_pace");
    const fgm = num(bag, "fgm");
    const fga = num(bag, "fga");
    const fg3m = num(bag, "fg3m");
    const fta = num(bag, "fta");
    const tov = num(bag, "tov", "turnover");
    const oreb = num(adv, "oreb_pct", "offensive_rebound_percentage") ?? teamRate(num(bag, "oreb"), (num(bag, "oreb") ?? 0) + (num(opp, "dreb") ?? 0));
    const dreb = num(adv, "dreb_pct", "defensive_rebound_percentage") ?? teamRate(num(bag, "dreb"), (num(bag, "dreb") ?? 0) + (num(opp, "oreb") ?? 0));
    const efg = fgm != null && fga ? teamRate((fgm ?? 0) + 0.5 * (fg3m ?? 0), fga) : asPercentPoints(num(bag, "fg_pct"));
    const tovPct = tov != null && fga != null ? teamRate(tov, fga + 0.44 * (fta ?? 0) + tov) : asPercentPoints(num(adv, "tm_tov_pct"));
    const oppRate = turnoverRatePct(
      num(opp, "tov", "turnover", "opp_tov") ?? num(against, "opp_tov", "tov"),
      num(opp, "fga", "opp_fga") ?? num(against, "opp_fga", "fga"),
      num(opp, "fta", "opp_fta") ?? num(against, "opp_fta", "fta"),
      num(against, "opp_turnover_pct", "opp_tov_pct") ?? num(opp, "tm_tov_pct", "tov_pct", "opp_tov_pct", "opp_turnover_pct"),
    );
    if (oppRate != null) oppTovPct.set(team.abbr, oppRate);
    const ftr = fta != null && fga ? teamRate(fta, fga) : undefined;
    const standing = standingMap.get(team.abbr);
    const wins = standing?.wins ?? num(bag, "w") ?? 0;
    const losses = standing?.losses ?? num(bag, "l") ?? 0;
    rows.push({
      abbr: team.abbr,
      name: team.fullName,
      conference: team.conference,
      wins,
      losses,
      record: `${wins}-${losses}`,
      net: round1(net ?? Number.NaN),
      off: round1(off ?? Number.NaN),
      def: round1(def ?? Number.NaN),
      pace: round1(pace ?? Number.NaN),
      efg: round1(efg ?? Number.NaN),
      tov: round1(tovPct ?? Number.NaN),
      oreb: round1(asPercentPoints(oreb) ?? Number.NaN),
      ftr: round1(ftr ?? Number.NaN),
      rim: round1(findRim(shoot) ?? asPercentPoints(num(against, "opp_fg_pct", "defended_at_rim_fg_pct")) ?? Number.NaN),
      glass: round1(asPercentPoints(dreb) ?? Number.NaN),
      dtov: Number.NaN,
      defEfg: round1(asPercentPoints(num(against, "opp_efg_pct") ?? num(opp, "opp_efg_pct")) ?? (() => {
        const oppFgm = num(opp, "fgm", "opp_fgm");
        const oppFga = num(opp, "fga", "opp_fga");
        const oppFg3m = num(opp, "fg3m", "opp_fg3m");
        return oppFgm != null && oppFga ? teamRate((oppFgm ?? 0) + 0.5 * (oppFg3m ?? 0), oppFga) ?? Number.NaN : Number.NaN;
      })()),
      defTov: round1(oppRate ?? Number.NaN),
      defFtr: round1(asPercentPoints(num(against, "opp_free_throw_attempt_rate", "opp_ftr") ?? num(opp, "opp_free_throw_attempt_rate")) ?? (() => {
        const oppFta = num(opp, "fta", "opp_fta");
        const oppFga = num(opp, "fga", "opp_fga");
        return oppFta != null && oppFga ? teamRate(oppFta, oppFga) ?? Number.NaN : Number.NaN;
      })()),
      ranks: {},
    });
  }
  if (!rows.length) return null;
  const ranked = rankTeamPower(applyDtovInfluence(rows, oppTovPct));
  if (!cachedUpdatedAt()) markUpdated();
  const payload = {
    mode: "live" as const,
    modeLabel: `Live ${active}-${String(active + 1).slice(2)}`,
    note: "Team Power Rankings use BALLDONTLIE GOAT team ratings and are ordered purely by Net Rating, highest first.",
    season: active,
    teams: ranked,
    average: leagueAverage(ranked),
    updatedAt: cachedUpdatedAt() || new Date().toISOString(),
  };
  if (active === season) await cacheSetAndWait(key, payload, TTL.averages);
  else await cacheSetAndWait(`power:dtov:${active}:${split}`, payload, TTL.averages);
  await cacheSetAndWait(`meta:power:${active}:${split}`, { teams: payload.teams.length }, TTL.averages);
  return payload;
}

function round1(value: number): number {
  return Number.isFinite(value) ? Math.round(value * 10) / 10 : Number.NaN;
}

export async function loadLiveLineupPool(
  teamAbbr: string,
  seasons: number[],
  split: SeasonSplit,
): Promise<{
  roster: LineupPlayer[];
  stints: LiveStint[];
  empty: boolean;
  games: Array<{ id: number; homeId: number; awayId: number; season: number }>;
} | null> {
  if (!goatEnabled()) return null;
  kickFreshness();
  const teams = await liveTeams();
  const team = teams.find((row) => row.abbr === teamAbbr);
  if (!team) return null;
  const key = `lineup:roster:${teamAbbr}:${seasons.join("-")}:${split}`;
  await cacheHydrate(key);
  const cached = cacheGet<{
    roster: LineupPlayer[];
    stints: LiveStint[];
    empty: boolean;
    games: Array<{ id: number; homeId: number; awayId: number; season: number }>;
  }>(key);
  if (cached) return cached;
  const stale = cachePeek<{
    roster: LineupPlayer[];
    stints: LiveStint[];
    empty: boolean;
    games: Array<{ id: number; homeId: number; awayId: number; season: number }>;
  }>(key);
  const rebuild = () => dedupe(key, async () => {
    const power = await loadLivePower(nbaLatestSeason(), "rs");
    const rank = new Map((power?.teams ?? []).map((row) => [row.abbr, row.ranks.net]));
    const rosterMap = new Map<string, LineupPlayer>();
    const stints: LiveStint[] = [];
    let gamesSeen = 0;
    const playGames: Array<{ id: number; homeId: number; awayId: number; season: number }> = [];
    for (const season of seasons) {
      const games = ((await fetchGoatTeamGames(season, team.id, split === "ps")) ?? []) as GameRow[];
      const finals = games.filter((game) => {
        if (!isNbaMatchup(game.home_team?.abbreviation, game.visitor_team?.abbreviation, game.home_team?.id ?? game.home_team_id, game.visitor_team?.id ?? game.visitor_team_id)) return false;
        return (game.status_state ?? game.status ?? "").toLowerCase().includes("final") || game.status_state === "final";
      });
      gamesSeen += finals.length;
      for (const game of finals) {
        const id = Number(game.id);
        const homeId = Number(game.home_team?.id ?? game.home_team_id);
        const awayId = Number(game.visitor_team?.id ?? game.visitor_team_id);
        if (Number.isInteger(id) && id > 0 && isNbaTeamId(homeId) && isNbaTeamId(awayId)) {
          playGames.push({ id, homeId, awayId, season });
        }
      }
      const gameById = new Map(finals.map((game) => [Number(game.id), game]));
      const rows = ((await fetchGoatLineupStatsSeason(season, team.id, split)) ?? []) as LineupStatRow[];
      for (const row of rows) {
        const idsOn = (row.player_ids ?? []).filter((id) => Number.isInteger(id));
        if (idsOn.length < 2) continue;
        const bag = bagOf(row);
        const min = num(bag, "min") ?? 0;
        const poss = num(bag, "poss", "possessions") ?? 0;
        const off = num(bag, "off_rating", "e_off_rating");
        const def = num(bag, "def_rating", "e_def_rating");
        const net = num(bag, "net_rating", "e_net_rating") ?? (off != null && def != null ? off - def : undefined);
        if (min <= 0 || poss <= 0 || off == null || def == null || net == null) continue;
        const game = gameById.get(Number(row.game_id));
        const home = game?.home_team?.abbreviation === teamAbbr || game?.home_team_id === team.id;
        const oppAbbr = home
          ? game?.visitor_team?.abbreviation
          : game?.home_team?.abbreviation;
        const oppRank = oppAbbr ? rank.get(oppAbbr) : undefined;
        const players = idsOn.map((id) => livePlayerId(id));
        for (const id of idsOn) {
          const liveId = livePlayerId(id);
          if (!rosterMap.has(liveId)) {
            rosterMap.set(liveId, { id: liveId, name: "", team: teamAbbr, pos: "—", start: season });
          }
        }
        stints.push({
          players,
          names: players,
          poss,
          min,
          off,
          def,
          net,
          pace: num(bag, "pace", "e_pace") ?? (min > 0 ? (48 * poss) / min : 0),
          ts: asPercentPoints(num(bag, "ts_pct")) ?? Number.NaN,
          efg: asPercentPoints(num(bag, "efg_pct")) ?? Number.NaN,
          oTov: asPercentPoints(num(bag, "tm_tov_pct")) ?? Number.NaN,
          oOreb: asPercentPoints(num(bag, "oreb_pct")) ?? Number.NaN,
          dreb: asPercentPoints(num(bag, "dreb_pct")) ?? Number.NaN,
          home: Boolean(home),
          opponent: oppRank == null ? "unknown" : oppRank <= 10 ? "top" : oppRank <= 20 ? "middle" : "bottom",
          gameId: Number(row.game_id) || 0,
        });
      }
    }
    const active = await activeIndex();
    for (const person of active.values()) {
      const onClub = person.team?.id === team.id || person.team?.abbreviation === teamAbbr;
      if (!onClub || !person.id) continue;
      const liveId = livePlayerId(person.id);
      if (rosterMap.has(liveId)) continue;
      rosterMap.set(liveId, {
        id: liveId,
        name: `${person.first_name ?? ""} ${person.last_name ?? ""}`.trim(),
        team: teamAbbr,
        pos: normalizePos(person.position),
        start: seasons[0] ?? nbaLatestSeason(),
      });
    }
    const ids = [...rosterMap.values()].map((player) => parseLivePlayerId(player.id)).filter((id): id is number => Boolean(id));
    const directory = await playerDirectory(ids);
    for (const player of rosterMap.values()) {
      const person = directory.get(parseLivePlayerId(player.id) ?? 0);
      if (!person) continue;
      player.name = `${person.first_name ?? ""} ${person.last_name ?? ""}`.trim();
      player.pos = normalizePos(person.position);
    }
    const empty = split === "ps" && gamesSeen === 0;
    const roster = namedPlayers([...rosterMap.values()]).sort((a, b) => a.name.localeCompare(b.name));
    const payload = { roster, stints, empty, games: playGames };
    if (stints.length || empty) cacheSet(key, payload, TTL.lineups);
    return payload;
  });
  // Serve the last lineup book at once while a stale one is rebuilt in the background.
  if (stale) {
    void rebuild().catch(() => undefined);
    return stale;
  }
  return rebuild();
}

export function liveModeLabel(season: number, updatedAt?: string): string {
  const label = `Live ${season}-${String(season + 1).slice(2)}`;
  if (!updatedAt) return label;
  return label;
}
