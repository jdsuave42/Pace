export type StatBag = Record<string, unknown>;

export type SeasonAverageRow = {
  player_id?: number;
  player?: {
    id?: number;
    first_name?: string;
    last_name?: string;
    position?: string;
  };
  team?: {
    id?: number;
    abbreviation?: string;
    full_name?: string;
    conference?: string;
  };
  season?: number;
  season_type?: string;
  stats?: StatBag;
  min?: string | number;
  pts?: number;
  reb?: number;
  ast?: number;
  stl?: number;
  blk?: number;
  turnover?: number;
  tov?: number;
  oreb?: number;
  dreb?: number;
  fgm?: number;
  fga?: number;
  fg3m?: number;
  fg3a?: number;
  ftm?: number;
  fta?: number;
  pf?: number;
  gp?: number;
  games_played?: number;
  minutes?: string | number;
};

export type MappedSeasonLine = {
  id: string;
  playerId: number;
  name: string;
  team: string;
  teamName: string;
  pos: string;
  gp: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  oreb: number;
  dreb: number;
  fgm: number;
  fga: number;
  fg3m: number;
  fg3a: number;
  ftm: number;
  fta: number;
  pf: number;
};

export type GameLike = {
  id?: number | string;
  status?: string;
  status_state?: string;
  postponed?: boolean;
};

export function parseMin(min: string | number | undefined | null): number {
  if (typeof min === "number") return Number.isFinite(min) ? min : 0;
  if (!min) return 0;
  if (min.includes(":")) {
    const [m, s] = min.split(":").map(Number);
    return (m || 0) + (s || 0) / 60;
  }
  return Number(min) || 0;
}

export function bagOf(row: SeasonAverageRow | StatBag | null | undefined): StatBag {
  if (!row) return {};
  const nested = (row as SeasonAverageRow).stats;
  if (nested && typeof nested === "object") return { ...(row as StatBag), ...nested };
  return row as StatBag;
}

export function num(bag: StatBag, ...keys: string[]): number | undefined {
  for (const key of keys) {
    const value = bag[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (typeof value === "string" && value.trim() && Number.isFinite(Number(value))) return Number(value);
  }
  return undefined;
}

export function livePlayerId(id: number): string {
  return `bdl-${id}`;
}

/** A display name must contain letters and must not be a numeric placeholder. */
export function hasRealPlayerName(name: string | undefined | null): boolean {
  const value = (name ?? "").trim();
  if (!value) return false;
  if (/^player\s*#?\d+$/i.test(value)) return false;
  if (/^#?\d+$/.test(value)) return false;
  return /[A-Za-z]/.test(value);
}

export function parseLivePlayerId(id: string): number | null {
  const match = /^bdl-(\d+)$/.exec(id);
  return match ? Number(match[1]) : null;
}

/**
 * Collapse BALLDONTLIE positions to G, F or C. Feeds mix forms like "G-F", "PG", "SF",
 * "Guard" and "Forward-Center"; the first listed position wins.
 */
export function normalizePos(position: string | undefined): string {
  const raw = (position ?? "").trim().toUpperCase();
  if (!raw) return "—";
  const first = raw.split(/[-/\s,]+/)[0] ?? raw;
  if (first === "PG" || first === "SG" || first.startsWith("G")) return "G";
  if (first === "SF" || first === "PF" || first.startsWith("F")) return "F";
  if (first.startsWith("C")) return "C";
  return "—";
}

export function mapSeasonLine(row: SeasonAverageRow): MappedSeasonLine | null {
  const player = row.player;
  const playerId = player?.id ?? row.player_id;
  if (!playerId) return null;
  const bag = bagOf(row);
  const gp = num(bag, "gp", "games_played") ?? row.games_played ?? 0;
  const min = parseMin(
    (bag.min as string | number | undefined) ??
      (bag.minutes as string | number | undefined) ??
      (bag.mpg as string | number | undefined) ??
      row.min ??
      row.minutes,
  );
  const pts = num(bag, "pts", "points") ?? 0;
  const fga = num(bag, "fga") ?? 0;
  if (gp < 1 && min <= 0 && pts <= 0 && fga <= 0) return null;
  const name = player ? `${player.first_name ?? ""} ${player.last_name ?? ""}`.trim() : "";
  const team = row.team?.abbreviation?.trim() || "—";
  return {
    id: livePlayerId(playerId),
    playerId,
    name,
    team,
    teamName: row.team?.full_name?.trim() || "—",
    pos: normalizePos(player?.position),
    gp,
    min,
    pts: num(bag, "pts") ?? 0,
    reb: num(bag, "reb") ?? 0,
    ast: num(bag, "ast") ?? 0,
    stl: num(bag, "stl") ?? 0,
    blk: num(bag, "blk") ?? 0,
    tov: num(bag, "tov", "turnover") ?? 0,
    oreb: num(bag, "oreb") ?? 0,
    dreb: num(bag, "dreb") ?? 0,
    fgm: num(bag, "fgm") ?? 0,
    fga: num(bag, "fga") ?? 0,
    fg3m: num(bag, "fg3m") ?? 0,
    fg3a: num(bag, "fg3a") ?? 0,
    ftm: num(bag, "ftm") ?? 0,
    fta: num(bag, "fta") ?? 0,
    pf: num(bag, "pf") ?? 0,
  };
}

export function isFinalGame(game: GameLike): boolean {
  if (game.postponed) return false;
  const state = (game.status_state ?? "").trim().toLowerCase();
  if (state === "final") return true;
  const status = (game.status ?? "").trim().toLowerCase();
  return status === "final" || status.startsWith("final");
}

export function shiftDate(date: string, days: number): string {
  const next = new Date(`${date}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + days);
  return next.toISOString().slice(0, 10);
}

export function utcToday(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function etToday(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function etMinutes(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

export type SyncSlot = "0330" | "0930";

export function dueSyncSlot(now: Date, done: Partial<Record<SyncSlot, string>>): SyncSlot | null {
  const date = etToday(now);
  const minutes = etMinutes(now);
  if (minutes >= 9 * 60 + 30 && done["0930"] !== date) return "0930";
  if (minutes >= 3 * 60 + 30 && minutes < 9 * 60 + 30 && done["0330"] !== date) return "0330";
  return null;
}

export function newlyFinalIds(games: GameLike[], ingested: Iterable<number | string>): number[] {
  const seen = new Set([...ingested].map((id) => Number(id)));
  const fresh: number[] = [];
  for (const game of games) {
    const id = Number(game.id);
    if (!Number.isInteger(id) || id < 1) continue;
    if (!isFinalGame(game) || seen.has(id)) continue;
    fresh.push(id);
  }
  return fresh;
}

export function per36(stat: number | undefined, min: number): number | undefined {
  if (stat == null || !Number.isFinite(stat) || min <= 0) return undefined;
  return (stat / min) * 36;
}

export function asPercentPoints(value: number | undefined): number | undefined {
  if (value == null || !Number.isFinite(value)) return undefined;
  return Math.abs(value) <= 1.5 ? value * 100 : value;
}

export function weighted(rows: Array<{ weight: number; value: number | undefined }>): number | undefined {
  let sum = 0;
  let weight = 0;
  for (const row of rows) {
    if (row.value == null || !Number.isFinite(row.value) || row.weight <= 0) continue;
    sum += row.value * row.weight;
    weight += row.weight;
  }
  return weight > 0 ? sum / weight : undefined;
}

export function teamRate(numer: number | undefined, denom: number | undefined): number | undefined {
  if (numer == null || denom == null || denom === 0) return undefined;
  return (numer / denom) * 100;
}
