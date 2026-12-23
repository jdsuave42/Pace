import type { MetricDef, PlayerRow } from "./types";

export type QueryOp = "gte" | "lte" | "gt" | "lt" | "eq";

export type QueryRule = {
  id: string;
  metric: string;
  op: QueryOp;
  value: string;
};

export type QueryState = {
  team: string;
  pos: string;
  minGames: string;
  minFloor: string;
  sort: string;
  dir: "asc" | "desc";
  limit: string;
  rules: QueryRule[];
  role?: "hitters" | "pitchers";
  season?: string;
  seasonFrom?: string;
  split?: "rs" | "ps";
};

export const QUERY_OPS: { id: QueryOp; label: string }[] = [
  { id: "gte", label: ">=" },
  { id: "lte", label: "<=" },
  { id: "gt", label: ">" },
  { id: "lt", label: "<" },
  { id: "eq", label: "=" },
];

export function emptyRule(metric: string): QueryRule {
  return { id: `${metric}-${Math.random().toString(36).slice(2, 8)}`, metric, op: "gte", value: "" };
}

export function displayInput(metric: MetricDef, raw: number): string {
  if (metric.kind === "pct") return (raw * 100).toFixed(metric.digits);
  if (metric.kind === "avg") return raw.toFixed(3).replace(/^0/, "");
  return raw.toFixed(metric.digits);
}

export function parseRuleValue(metric: MetricDef, input: string): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return null;
  return metric.kind === "pct" ? n / 100 : n;
}

function compare(actual: number, op: QueryOp, target: number): boolean {
  if (op === "gte") return actual >= target;
  if (op === "lte") return actual <= target;
  if (op === "gt") return actual > target;
  if (op === "lt") return actual < target;
  return actual === target;
}

function matches(actual: number, op: QueryOp, target: number, metric: MetricDef): boolean {
  if (op !== "eq") return compare(actual, op, target);
  const scale = metric.kind === "pct" ? 100 : 1;
  const digits = metric.kind === "avg" ? 3 : metric.digits;
  return Number((actual * scale).toFixed(digits)) === Number((target * scale).toFixed(digits));
}

export function applyQuery(players: PlayerRow[], metrics: MetricDef[], state: QueryState, floorKey: string, gamesKey: string): PlayerRow[] {
  const minGames = Number(state.minGames);
  const minFloor = Number(state.minFloor);
  const filtered = players.filter((player) => {
    if (state.team !== "ALL" && player.team !== state.team) return false;
    if (state.pos !== "ALL" && player.pos !== state.pos && !player.pos.split(/[-/]/).includes(state.pos)) return false;
    if (Number.isFinite(minGames) && state.minGames !== "" && (player.values[gamesKey] ?? 0) < minGames) return false;
    if (Number.isFinite(minFloor) && state.minFloor !== "" && (player.values[floorKey] ?? 0) < minFloor) return false;
    return state.rules.every((rule) => {
      const metric = metrics.find((m) => m.key === rule.metric);
      if (!metric) return true;
      const target = parseRuleValue(metric, rule.value);
      if (target == null) return true;
      const actual = player.values[metric.key];
      if (actual == null || !Number.isFinite(actual)) return false;
      return matches(actual, rule.op, target, metric);
    });
  });
  const dir = state.dir === "asc" ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => {
    const left = a.values[state.sort];
    const right = b.values[state.sort];
    const leftMissing = left == null || !Number.isFinite(left);
    const rightMissing = right == null || !Number.isFinite(right);
    if (leftMissing && rightMissing) return 0;
    if (leftMissing) return 1;
    if (rightMissing) return -1;
    return (left - right) * dir;
  });
  const limit = Number(state.limit);
  if (Number.isFinite(limit) && limit > 0) return sorted.slice(0, limit);
  return sorted;
}

export function readQueryState(params: URLSearchParams, fallback: QueryState): QueryState {
  const cleared = params.get("rules") === "none";
  const rules = params.getAll("rule").flatMap((raw, index) => {
    const [metric, op, value] = raw.split(":");
    if (!metric || !QUERY_OPS.some((item) => item.id === op) || value == null) return [];
    return [{ id: `rule-${index}`, metric, op: op as QueryOp, value }];
  });
  const dir = params.get("dir") === "asc" ? "asc" : params.get("dir") === "desc" ? "desc" : fallback.dir;
  const role = params.get("role") === "pitchers" ? "pitchers" : params.get("role") === "hitters" ? "hitters" : fallback.role;
  const split = params.get("split") === "ps" ? "ps" : params.get("split") === "rs" ? "rs" : fallback.split;
  const season = params.get("to") || params.get("season") || fallback.season;
  const seasonFrom = params.get("from") || params.get("season") || fallback.seasonFrom || season;
  return {
    team: params.get("team") || fallback.team,
    pos: params.get("pos") || fallback.pos,
    minGames: params.get("gp") ?? fallback.minGames,
    minFloor: params.get("floor") ?? fallback.minFloor,
    sort: params.get("sort") || fallback.sort,
    dir,
    limit: params.get("limit") ?? fallback.limit,
    rules: cleared ? [] : rules.length ? rules : fallback.rules,
    role,
    season,
    seasonFrom,
    split,
  };
}

export function writeQueryState(state: QueryState, includeRole: boolean, includeSeason = false): string {
  const params = new URLSearchParams();
  if (includeRole && state.role) params.set("role", state.role);
  if (includeSeason && state.season) params.set("season", state.season);
  if (includeSeason && state.seasonFrom) params.set("from", state.seasonFrom);
  if (includeSeason && state.season) params.set("to", state.season);
  if (includeSeason && state.split) params.set("split", state.split);
  if (state.team !== "ALL") params.set("team", state.team);
  if (state.pos !== "ALL") params.set("pos", state.pos);
  if (state.minGames) params.set("gp", state.minGames);
  if (state.minFloor) params.set("floor", state.minFloor);
  params.set("sort", state.sort);
  params.set("dir", state.dir);
  if (state.limit) params.set("limit", state.limit);
  const active = state.rules.filter((rule) => rule.value.trim());
  if (!active.length) params.set("rules", "none");
  for (const rule of active) {
    params.append("rule", `${rule.metric}:${rule.op}:${rule.value.trim()}`);
  }
  return params.toString();
}

function csvCell(value: string): string {
  if (/[",\n]/.test(value)) return `"${value.replace(/"/g, '""')}"`;
  return value;
}

export function rowsToCsv(players: PlayerRow[], metrics: MetricDef[], format: (metric: MetricDef, value: number) => string): string {
  const showSeason = players.some((player) => player.season != null);
  const header = ["Player", ...(showSeason ? ["Season"] : []), "Club", "Pos", ...metrics.map((m) => m.label)];
  const lines = [header.map(csvCell).join(",")];
  for (const player of players) {
    const cells = [
      player.name,
      ...(showSeason ? [player.season == null ? "" : `${player.season}-${String(player.season + 1).slice(2)}`] : []),
      player.team,
      player.pos,
      ...metrics.map((metric) => {
        const value = player.values[metric.key];
        return value == null || !Number.isFinite(value) ? "" : format(metric, value);
      }),
    ];
    lines.push(cells.map(csvCell).join(","));
  }
  return lines.join("\n");
}
