import { cacheFresh, cacheGet, cacheHydrate, cachePeek, cacheSet, enqueueGoat, TTL } from "./cache";
import { goatEnabled } from "./nba-goat";
import { isFinalGame } from "./nba-goat-map";
import { isNbaMatchup, isNbaTeamRow } from "./nba-teams";
import { cachedUpdatedAt, ensureFreshness } from "./nba-refresh";
import type { NbaGame, NbaRaw, NbaTeam } from "./types";
import sample from "@/data/nba-sample.json";

const BASE = "https://api.balldontlie.io/v1";

type BdlTeam = {
  id: number;
  conference: string;
  city: string;
  name: string;
  full_name: string;
  abbreviation: string;
};

type BdlGame = {
  id: number;
  date: string;
  status: string;
  status_state?: string;
  postponed?: boolean;
  period: number;
  time: string;
  home_team_score: number;
  visitor_team_score: number;
  home_team: BdlTeam;
  visitor_team: BdlTeam;
};

type BdlPlayer = {
  id: number;
  first_name: string;
  last_name: string;
  position: string;
  team: BdlTeam;
};

function apiKey(): string {
  return process.env.BALLDONTLIE_API_KEY?.trim() ?? "";
}

export function keyConfigured(): boolean {
  return apiKey() !== "";
}

async function bdlGet<T>(path: string): Promise<{ ok: true; data: T } | { ok: false; status: number }> {
  const key = apiKey();
  if (!key) return { ok: false, status: 0 };
  return enqueueGoat("normal", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await fetch(`${BASE}${path}`, {
        headers: { Authorization: key },
        cache: "no-store",
      });
      if (res.status === 429 && attempt < 3) {
        const retry = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retry) && retry > 0 ? Math.min(30_000, retry * 1000) : [1500, 3000, 6000][attempt] ?? 6000;
        await new Promise((resolve) => setTimeout(resolve, wait));
        continue;
      }
      if (!res.ok) return { ok: false as const, status: res.status };
      return { ok: true as const, data: (await res.json()) as T };
    }
    return { ok: false as const, status: 429 };
  });
}

function mapTeam(t: BdlTeam): NbaTeam {
  return {
    id: t.id,
    abbr: t.abbreviation,
    city: t.city,
    name: t.name,
    fullName: t.full_name,
    conference: t.conference,
  };
}

export function sampleTeams(): NbaTeam[] {
  return sample.teams;
}

export function samplePlayers(): NbaRaw[] {
  return sample.players as NbaRaw[];
}

export async function getTeams(): Promise<{ teams: NbaTeam[]; live: boolean }> {
  const cached = cacheGet<{ teams: NbaTeam[]; live: boolean }>("teams");
  if (cached) return { ...cached, teams: cached.teams.filter((team) => isNbaTeamRow(team)) };
  if (!keyConfigured()) {
    const fallback = { teams: sampleTeams(), live: false };
    return fallback;
  }
  const res = await bdlGet<{ data: BdlTeam[] }>("/teams");
  if (!res.ok) return { teams: sampleTeams(), live: false };
  const teams = res.data.data
    .filter((t) => isNbaTeamRow(t) && t.abbreviation && t.conference)
    .map(mapTeam)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
  const payload = { teams: teams.length ? teams : sampleTeams(), live: teams.length > 0 };
  if (payload.live) cacheSet("teams", payload, TTL.directory);
  return payload;
}

export async function getGames(date: string): Promise<{ games: NbaGame[]; live: boolean; note: string; updatedAt?: string }> {
  if (goatEnabled()) await ensureFreshness();
  const key = `games:${date}`;
  await cacheHydrate(key);
  const cached = cachePeek<{ games: NbaGame[]; live: boolean; note: string; updatedAt?: string }>(key) ?? cacheGet<{ games: NbaGame[]; live: boolean; note: string; updatedAt?: string }>(key);
  if (cached && cacheFresh(key)) {
    return {
      ...cached,
      games: cached.games.filter((game) => isNbaMatchup(game.homeAbbr, game.awayAbbr)),
      updatedAt: cachedUpdatedAt() || cached.updatedAt,
    };
  }
  if (!keyConfigured()) {
    return {
      games: [],
      live: false,
      note: "Live games are unavailable until the BALLDONTLIE key is configured.",
    };
  }
  const res = await bdlGet<{ data: BdlGame[] }>(`/games?dates[]=${encodeURIComponent(date)}&per_page=100`);
  if (!res.ok) {
    if (cached) {
      return {
        ...cached,
        games: cached.games.filter((game) => isNbaMatchup(game.homeAbbr, game.awayAbbr)),
        note: "Showing the last live scoreboard while the feed refreshes.",
      };
    }
    return {
      games: [],
      live: false,
      note:
        res.status === 429
          ? "Live requests are paused briefly to stay within the GOAT rate limit. Sample scores are not substituted."
          : "Live games are unavailable right now. Sample scores are not substituted.",
    };
  }
  const games = res.data.data.filter((g) => isNbaMatchup(g.home_team?.abbreviation, g.visitor_team?.abbreviation, g.home_team?.id, g.visitor_team?.id)).map((g) => ({
    id: String(g.id),
    date: g.date,
    status: isFinalGame(g) ? "Final" : g.status,
    period: g.period,
    time: g.time,
    homeAbbr: g.home_team.abbreviation,
    homeName: g.home_team.full_name,
    homeScore: g.home_team_score,
    awayAbbr: g.visitor_team.abbreviation,
    awayName: g.visitor_team.full_name,
    awayScore: g.visitor_team_score,
  }));
  const payload = {
    games,
    live: true,
    note: "Live games from the BALLDONTLIE API, checked every few minutes.",
    updatedAt: cachedUpdatedAt() || new Date().toISOString(),
  };
  cacheSet(key, payload, TTL.games);
  return payload;
}

export async function getRoster(teamId: number): Promise<{ players: { id: number; name: string; pos: string }[]; live: boolean }> {
  const key = `roster:${teamId}`;
  const cached = cacheGet<{ players: { id: number; name: string; pos: string }[]; live: boolean }>(key);
  if (cached) return cached;
  if (!keyConfigured() || !Number.isInteger(teamId) || teamId < 1) {
    return { players: [], live: false };
  }
  const res = await bdlGet<{ data: BdlPlayer[] }>(`/players?team_ids[]=${teamId}&per_page=100`);
  if (!res.ok) return { players: [], live: false };
  const players = res.data.data.map((p) => ({
    id: p.id,
    name: `${p.first_name} ${p.last_name}`.trim(),
    pos: p.position || "—",
  }));
  const payload = { players, live: true };
  cacheSet(key, payload, TTL.directory);
  return payload;
}

type SeasonRow = {
  player_id?: number;
  player?: { id: number; first_name: string; last_name: string; position?: string };
  team?: BdlTeam;
  games_played?: number;
  min?: string | number;
  pts?: number;
  reb?: number;
  ast?: number;
  stl?: number;
  blk?: number;
  turnover?: number;
  oreb?: number;
  dreb?: number;
  fgm?: number;
  fga?: number;
  fg3m?: number;
  fg3a?: number;
  ftm?: number;
  fta?: number;
  pf?: number;
};

function parseMin(min: string | number | undefined): number {
  if (typeof min === "number") return min;
  if (!min) return 0;
  if (min.includes(":")) {
    const [m, s] = min.split(":").map(Number);
    return (m || 0) + (s || 0) / 60;
  }
  return Number(min) || 0;
}

/** Paid-tier season averages. Free keys return 401/403 and the sample set is used. */
export async function getSeasonAverages(season: number): Promise<{ players: NbaRaw[]; live: boolean }> {
  const cached = cacheGet<{ players: NbaRaw[]; live: boolean }>(`avg:${season}`);
  if (cached) return cached;
  if (!keyConfigured()) return { players: samplePlayers(), live: false };

  const rows: SeasonRow[] = [];
  let cursor: number | null = null;
  for (let page = 0; page < 6; page += 1) {
    const alt = await fetchSeasonPage(season, cursor);
    if (!alt.ok) {
      if (page === 0) return { players: samplePlayers(), live: false };
      break;
    }
    rows.push(...alt.rows);
    cursor = alt.next;
    if (!cursor) break;
  }

  const players = rows
    .map((row) => mapSeason(row))
    .filter((p): p is NbaRaw => p != null && p.gp >= 10 && p.min >= 12);
  if (players.length < 20) return { players: samplePlayers(), live: false };
  const payload = { players, live: true };
  cacheSet(`avg:${season}`, payload, TTL.averages);
  return payload;
}

async function fetchSeasonPage(
  season: number,
  cursor: number | null,
): Promise<{ ok: true; rows: SeasonRow[]; next: number | null } | { ok: false }> {
  const key = apiKey();
  if (!key) return { ok: false };
  const cursorQ = cursor ? `&cursor=${cursor}` : "";
  const url = `https://api.balldontlie.io/nba/v1/season_averages/general?season=${season}&season_type=regular&type=base&per_page=100${cursorQ}`;
  return enqueueGoat("core", async () => {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await fetch(url, { headers: { Authorization: key }, cache: "no-store" });
      if ((res.status === 429 || res.status >= 500) && attempt < 3) {
        const retry = Number(res.headers.get("retry-after"));
        const wait = Number.isFinite(retry) && retry > 0 ? Math.min(30_000, retry * 1000) : [1500, 3000, 6000][attempt] ?? 6000;
        await new Promise((resolve) => setTimeout(resolve, wait));
        continue;
      }
      if (!res.ok) return { ok: false as const };
      const body = (await res.json()) as { data: SeasonRow[]; meta?: { next_cursor?: number | null } };
      return { ok: true as const, rows: body.data ?? [], next: body.meta?.next_cursor ?? null };
    }
    return { ok: false as const };
  });
}

function mapSeason(row: SeasonRow): NbaRaw | null {
  const player = row.player;
  const idNum = player?.id ?? row.player_id;
  if (!idNum || !player) return null;
  const team = row.team;
  return {
    id: `live-${idNum}`,
    name: `${player.first_name} ${player.last_name}`.trim(),
    team: team?.abbreviation ?? "—",
    teamName: team?.full_name ?? "—",
    pos: player.position || "—",
    gp: row.games_played ?? 0,
    min: parseMin(row.min),
    pts: row.pts ?? 0,
    reb: row.reb ?? 0,
    ast: row.ast ?? 0,
    stl: row.stl ?? 0,
    blk: row.blk ?? 0,
    tov: row.turnover ?? 0,
    oreb: row.oreb ?? 0,
    dreb: row.dreb ?? 0,
    fgm: row.fgm ?? 0,
    fga: row.fga ?? 0,
    fg3m: row.fg3m ?? 0,
    fg3a: row.fg3a ?? 0,
    ftm: row.ftm ?? 0,
    fta: row.fta ?? 0,
    pf: row.pf ?? 0,
  };
}

function sampleGames(date: string): NbaGame[] {
  const pairs: [string, string, string, string, number, number, string][] = [
    ["BOS", "Boston Celtics", "NYK", "New York Knicks", 112, 104, "Final"],
    ["LAL", "Los Angeles Lakers", "GSW", "Golden State Warriors", 118, 121, "Final"],
    ["DEN", "Denver Nuggets", "MIN", "Minnesota Timberwolves", 109, 101, "Final"],
    ["MIL", "Milwaukee Bucks", "CLE", "Cleveland Cavaliers", 98, 0, "7:30 pm"],
    ["OKC", "Oklahoma City Thunder", "DAL", "Dallas Mavericks", 0, 0, "8:00 pm"],
    ["PHX", "Phoenix Suns", "SAC", "Sacramento Kings", 0, 0, "10:00 pm"],
  ];
  return pairs.map((p, i) => ({
    id: `sample-${date}-${i}`,
    date,
    status: p[6],
    period: p[6] === "Final" ? 4 : 0,
    time: "",
    homeAbbr: p[0],
    homeName: p[1],
    homeScore: p[4],
    awayAbbr: p[2],
    awayName: p[3],
    awayScore: p[5],
  }));
}

export function currentNbaSeason(now = new Date()): number {
  // BALLDONTLIE season year is the year the season starts.
  return now.getUTCMonth() >= 9 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
}
