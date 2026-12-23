import { PLAIN_LABELS } from "./labels";
import { displayInput, type QueryOp, type QueryRule, type QueryState } from "./query";
import { NBA_DESK_SEASON, nbaQueryFloors, nbaSeasonLabel, type SeasonSplit } from "./season";
import { compactSearchText, normalizeSearchText, playerMatchesQuery } from "./player-search";
import type { MetricDef, PlayerRow } from "./types";

const NBA_QUERY_FLOORS = nbaQueryFloors(NBA_DESK_SEASON);

export const NBA_QUERY_DEFAULT: QueryState = {
  team: "ALL",
  pos: "ALL",
  minGames: NBA_QUERY_FLOORS.minGames,
  minFloor: NBA_QUERY_FLOORS.minFloor,
  sort: "pts36",
  dir: "desc",
  limit: "25",
  rules: [],
  season: String(NBA_DESK_SEASON),
  split: "rs",
};

export const SEARCH_EXAMPLES = [
  "Jokic",
  "compare Wemby and Chet",
  "highest net rating teams",
  "best 3PT% guards",
  "please show me centers with over a .20 ftr less then a .47 3pr that also have below average turnover economy",
  "Nuggets lineups",
] as const;

export const QUERY_EXAMPLES = [
  "please show me centers with over a .20 ftr less then a .47 3pr that also have below average turnover economy",
  "best 3PT% guards",
  "forwards with above average true shooting",
  "centers with elite free throw rate",
] as const;

export type SearchTeam = {
  abbr: string;
  name: string;
  net: number;
  off: number;
  def: number;
  ranks: Record<string, number>;
};

export type SearchContext = {
  players: PlayerRow[];
  teams: SearchTeam[];
  metrics: MetricDef[];
};

export type ParsedQuery = {
  state: QueryState;
  summary: string[];
  notes: string[];
  understood: boolean;
};

export type HomeAnswer =
  | { kind: "idle" }
  | { kind: "reject"; message: string; examples: readonly string[] }
  | { kind: "shortcut"; title: string; href: string; blurb: string }
  | { kind: "players"; title: string; players: PlayerRow[] }
  | { kind: "teams"; title: string; teams: SearchTeam[] }
  | { kind: "compare"; title: string; players: PlayerRow[]; href: string }
  | { kind: "lineups"; title: string; href: string; blurb: string }
  | {
      kind: "query";
      title: string;
      players: PlayerRow[];
      metrics: MetricDef[];
      href: string;
      summary: string[];
      notes: string[];
    };

const REJECT = "Pace & Pitch Search only answers questions using the site's NBA data.";

const OFF_TOPIC = [
  "weather", "forecast", "recipe", "recipes", "cook", "cooking", "politics", "election", "president",
  "python", "javascript", "typescript", "coding", "program", "homework", "movie", "movies", "song",
  "lyrics", "crypto", "bitcoin", "stock market", "joke", "jokes", "how are you", "who are you",
  "capital of", "history of", "translate", "poem",
];

const NICKNAMES: Record<string, string> = {
  wemby: "victor wembanyama",
  wembanyama: "victor wembanyama",
  jokic: "nikola jokic",
  embiid: "joel embiid",
  chet: "chet holmgren",
  holmgren: "chet holmgren",
  sga: "shai gilgeous-alexander",
  shai: "shai gilgeous-alexander",
  luka: "luka doncic",
  doncic: "luka doncic",
  curry: "stephen curry",
  steph: "stephen curry",
  giannis: "giannis antetokounmpo",
  lebron: "lebron james",
  durant: "kevin durant",
  kd: "kevin durant",
};

const METRIC_ALIASES: { key: string; phrases: string[] }[] = [
  { key: "tovEcon", phrases: ["turnover economy", "tov economy", "tov econ", "turnover econ"] },
  { key: "tovPct", phrases: ["turnover rate", "turnover percentage", "tov%", "tov pct", "tov"] },
  { key: "tpar", phrases: ["three point rate", "three-point rate", "3pt rate", "3p rate", "3par", "3pr", "3p ar"] },
  { key: "ftr", phrases: ["free throw rate", "free-throw rate", "ft rate", "ftr"] },
  { key: "fg3Pct", phrases: ["three point percentage", "three-point percentage", "3pt%", "3p%", "3pt pct", "3pt"] },
  { key: "ts", phrases: ["true shooting", "shooting efficiency", "ts%", "ts"] },
  { key: "efg", phrases: ["effective field goal", "shot making", "efg%", "efg"] },
  { key: "astTo", phrases: ["assist to turnover", "assist-to-turnover", "ast/tov", "ast/to", "a/to"] },
  { key: "pts36", phrases: ["scoring per 36", "points per 36", "pts/36", "pts36"] },
  { key: "ast36", phrases: ["playmaking per 36", "assists per 36", "ast/36", "ast36"] },
  { key: "reb36", phrases: ["rebounding per 36", "rebounds per 36", "reb/36", "reb36"] },
  { key: "stl36", phrases: ["steals per 36", "stl/36"] },
  { key: "blk36", phrases: ["blocks per 36", "blk/36"] },
  { key: "fgPct", phrases: ["field goal percentage", "fg%"] },
  { key: "ftPct", phrases: ["free throw percentage", "ft%"] },
  { key: "net", phrases: ["net rating", "net rtg"] },
  { key: "off", phrases: ["offense rating", "offensive rating", "ortg"] },
  { key: "def", phrases: ["defense rating", "defensive rating", "drtg"] },
  { key: "rts", phrases: ["shooting vs league", "relative true shooting", "rts%", "rts"] },
  { key: "stocks36", phrases: ["stocks per 36", "steals and blocks", "stocks"] },
  { key: "fg3a36", phrases: ["three point attempts per 36", "three-point attempts per 36", "three point attempts", "three-point attempts", "3pa/36", "3pa36", "3pa"] },
  { key: "fga36", phrases: ["shot volume", "field goal attempts per 36", "field-goal attempts per 36", "field goal attempts", "field-goal attempts", "fga/36", "fga36", "fga"] },
  { key: "fta36", phrases: ["free throw attempts per 36", "free-throw attempts per 36", "free throw attempts", "free-throw attempts", "fta/36", "fta36", "fta"] },
  { key: "drbPct", phrases: ["defensive rebound rate", "defensive rebound percentage", "drb%", "drb", "dreb%"] },
  { key: "orebPct", phrases: ["offensive rebound rate", "offensive rebound percentage", "oreb%"] },
  { key: "rimDiff", phrases: ["rim difference", "rim diff"] },
  { key: "potAst36", phrases: ["potential assists", "pot assists", "potast/36"] },
  { key: "boxNet", phrases: ["player net rating", "box net"] },
  { key: "usgPct", phrases: ["usage rate", "usg%"] },
  { key: "astPct", phrases: ["assist percentage", "ast%"] },
];

const POSITIONS: { pos: string; phrases: string[] }[] = [
  { pos: "C", phrases: ["centers", "center", "centres", "centre"] },
  { pos: "G", phrases: ["point guards", "shooting guards", "guards", "guard"] },
  { pos: "F", phrases: ["power forwards", "small forwards", "forwards", "forward", "wings", "wing"] },
];

const POS_TOKENS: Record<string, string> = {
  c: "C", pg: "G", sg: "G", g: "G", sf: "F", pf: "F", f: "F",
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function normalizeQuery(input: string): string {
  return input
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B\u2032`´']/g, "")
    .replace(/\bless then\b/g, "less than")
    .replace(/\bmore then\b/g, "more than")
    .replace(/\bgreater then\b/g, "greater than")
    .replace(/[^a-z0-9.%/<>=+\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasPhrase(text: string, phrase: string): boolean {
  const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(phrase)}(?:\\s|$)`);
  return pattern.test(text);
}

function metricByKey(metrics: MetricDef[], key: string): MetricDef | undefined {
  return metrics.find((metric) => metric.key === key);
}

function labelFor(metric: MetricDef | undefined, key: string): string {
  if (key === "tovEcon") return "Turnover Economy";
  if (key === "ftr") return "Free-Throw Rate";
  if (key === "tpar") return "Three-Point Rate";
  if (key === "fg3Pct") return "Three-Point Percentage";
  if (key === "ts") return "Shooting Efficiency";
  return metric?.label ?? key;
}

function appeared(players: PlayerRow[]): PlayerRow[] {
  return players.filter((player) => player.appeared !== false);
}

function average(players: PlayerRow[], key: string): number {
  const rows = appeared(players);
  if (!rows.length) return 0;
  return rows.reduce((sum, player) => sum + (player.values[key] ?? 0), 0) / rows.length;
}

function cutoff(players: PlayerRow[], metric: MetricDef, fraction: number, side: "top" | "bottom"): number {
  const values = appeared(players).map((player) => player.values[metric.key] ?? 0);
  if (!values.length) return 0;
  const bestFirst = [...values].sort((a, b) => (metric.higherBetter ? b - a : a - b));
  const ordered = side === "top" ? bestFirst : [...bestFirst].reverse();
  const index = Math.max(0, Math.min(ordered.length - 1, Math.ceil(ordered.length * fraction) - 1));
  return ordered[index] ?? 0;
}

function ruleValue(metric: MetricDef, raw: number): string {
  const stored = metric.kind === "pct" && raw <= 1 ? raw : metric.kind === "pct" ? raw / 100 : raw;
  return displayInput(metric, stored);
}

function parseNumber(token: string): number | null {
  const cleaned = token.replace(/%$/, "");
  if (!cleaned || cleaned === "." || cleaned === "-") return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

type FoundMetric = { key: string; index: number; phrase: string };

function findMetrics(text: string, metrics: MetricDef[] = []): FoundMetric[] {
  const found: FoundMetric[] = [];
  const taken: Array<[number, number]> = [];
  const dynamic = metrics.flatMap((metric) => {
    const phrases = [metric.key, metric.label.toLowerCase(), (PLAIN_LABELS[metric.key] ?? "").toLowerCase()]
      .map((phrase) => phrase.trim())
      .filter((phrase) => phrase.length >= 3 && phrase !== "net" && phrase !== "off" && phrase !== "def");
    return phrases.map((phrase) => ({ key: metric.key, phrase }));
  });
  const aliases = [...METRIC_ALIASES.flatMap((metric) => metric.phrases.map((phrase) => ({ key: metric.key, phrase }))), ...dynamic]
    .sort((a, b) => b.phrase.length - a.phrase.length);
  for (const alias of aliases) {
    const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(alias.phrase)}(?=\\s|$)`, "g");
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(text))) {
      const start = match.index + (match[0].startsWith(" ") ? 1 : 0);
      const end = start + alias.phrase.length;
      if (taken.some(([from, to]) => start < to && end > from)) continue;
      taken.push([start, end]);
      found.push({ key: alias.key, index: start, phrase: alias.phrase });
    }
  }
  return found.sort((a, b) => a.index - b.index);
}

function operatorHits(window: string): { index: number; op: QueryOp }[] {
  const hits: { index: number; op: QueryOp }[] = [];
  const patterns: { op: QueryOp; pattern: RegExp }[] = [
    { op: "gte", pattern: /(?:>=|=>|\bat least\b|\bno less than\b)/g },
    { op: "lte", pattern: /(?:<=|=<|\bat most\b|\bno more than\b)/g },
    { op: "gt", pattern: /(?:>|\bover\b|\babove\b|\bmore than\b|\bgreater than\b|\bhigher than\b)/g },
    { op: "lt", pattern: /(?:<|\bunder\b|\bbelow\b|\bless than\b|\blower than\b)/g },
  ];
  for (const entry of patterns) {
    let match: RegExpExecArray | null;
    while ((match = entry.pattern.exec(window))) hits.push({ index: match.index, op: entry.op });
  }
  return hits.sort((a, b) => a.index - b.index);
}

function operatorFrom(window: string): QueryOp | null {
  return operatorHits(window).at(-1)?.op ?? null;
}

function firstOperator(window: string): QueryOp | null {
  return operatorHits(window)[0]?.op ?? null;
}

function metricEnd(found: FoundMetric): number {
  return found.index + found.phrase.length;
}

function clauseBefore(text: string, found: FoundMetric, metrics: FoundMetric[]): string {
  const previous = [...metrics].reverse().find((item) => metricEnd(item) <= found.index);
  return text.slice(previous ? metricEnd(previous) : 0, found.index).trim();
}

function clauseAfter(text: string, found: FoundMetric, metrics: FoundMetric[]): string {
  const next = metrics.find((item) => item.index >= metricEnd(found));
  return text.slice(metricEnd(found), next ? next.index : text.length).trim();
}

function relativeRule(window: string, metric: MetricDef, players: PlayerRow[]): { op: QueryOp; value: string; note: string } | null {
  const avg = average(players, metric.key);
  const shown = displayInput(metric, avg);
  if (/\b(?:below|under) average\b/.test(window)) {
    return { op: "lt", value: shown, note: `${labelFor(metric, metric.key)} below average (${shown})` };
  }
  if (/\b(?:above|over) average\b/.test(window)) {
    return { op: "gt", value: shown, note: `${labelFor(metric, metric.key)} above average (${shown})` };
  }
  if (/\b(?:high|good|strong|solid)\b/.test(window)) {
    return {
      op: metric.higherBetter ? "gt" : "lt",
      value: shown,
      note: `${labelFor(metric, metric.key)} ${metric.higherBetter ? "above" : "below"} average (${shown})`,
    };
  }
  if (/\b(?:low|poor|weak)\b/.test(window)) {
    return {
      op: metric.higherBetter ? "lt" : "gt",
      value: shown,
      note: `${labelFor(metric, metric.key)} ${metric.higherBetter ? "below" : "above"} average (${shown})`,
    };
  }
  if (/\bbetter than average\b/.test(window)) {
    return {
      op: metric.higherBetter ? "gt" : "lt",
      value: shown,
      note: `${labelFor(metric, metric.key)} better than average (${shown})`,
    };
  }
  if (/\bworse than average\b/.test(window)) {
    return {
      op: metric.higherBetter ? "lt" : "gt",
      value: shown,
      note: `${labelFor(metric, metric.key)} worse than average (${shown})`,
    };
  }
  const top = window.match(/\b(?:elite|top)\s*(\d+)?\s*%?/);
  if (/\belite\b/.test(window) || /\btop\s*(?:10|ten)\s*%/.test(window) || /\btop\s*10%/.test(window)) {
    const fraction = top?.[1] ? Number(top[1]) / 100 : 0.1;
    const raw = cutoff(players, metric, fraction || 0.1, "top");
    const value = displayInput(metric, raw);
    const op: QueryOp = metric.higherBetter ? "gte" : "lte";
    return { op, value, note: `${labelFor(metric, metric.key)} top ${Math.round((fraction || 0.1) * 100)}%` };
  }
  const bottom = window.match(/\bbottom\s*(\d+)\s*%/);
  if (bottom || /\bbottom quartile\b/.test(window)) {
    const fraction = bottom ? Number(bottom[1]) / 100 : 0.25;
    const raw = cutoff(players, metric, fraction, "bottom");
    const value = displayInput(metric, raw);
    const op: QueryOp = metric.higherBetter ? "lte" : "gte";
    return { op, value, note: `${labelFor(metric, metric.key)} bottom ${Math.round(fraction * 100)}%` };
  }
  return null;
}

function numericRule(window: string, metric: MetricDef): { op: QueryOp; value: string } | null {
  const numbers = [...window.matchAll(/(?:^|\s)(\d+\.\d+|\.\d+|\d+%?)(?=\s|$)/g)];
  const last = numbers.at(-1)?.[1];
  if (!last) return null;
  const parsed = parseNumber(last);
  if (parsed == null) return null;
  const op = operatorFrom(window) ?? "gte";
  return { op, value: ruleValue(metric, parsed) };
}

function numericRuleAfter(window: string, metric: MetricDef): { op: QueryOp; value: string } | null {
  const numbers = [...window.matchAll(/(?:^|\s)(\d+\.\d+|\.\d+|\d+%?)(?=\s|$)/g)];
  const first = numbers[0];
  if (!first?.[1] || first.index == null) return null;
  const operators = operatorHits(window);
  const laterOperator = operators.find((hit) => hit.index > first.index);
  if (laterOperator) return null;
  const parsed = parseNumber(first[1]);
  if (parsed == null) return null;
  const op = operators[0]?.op ?? "gte";
  if (!operators.length && !/^(?:\d+\.\d+|\.\d+|\d+%?)/.test(window)) return null;
  return { op, value: ruleValue(metric, parsed) };
}

function relativeLead(window: string, metric: MetricDef, players: PlayerRow[]): { op: QueryOp; value: string; note: string } | null {
  if (!/^(?:is |are |with )?(?:below average|under average|above average|over average|better than average|worse than average|elite\b|top\s*(?:\d+|ten)\s*%|bottom\s*\d+\s*%|bottom quartile)/.test(window)) {
    return null;
  }
  return relativeRule(window, metric, players);
}

function leadingClaim(window: string): string {
  const match = window.match(/^(?:(?:over|above|under|below|at least|at most|more than|less than|greater than|no less than|no more than)\s+)?(?:a |an )?(?:\d+\.\d+|\.\d+|\d+%?)/);
  return match?.[0] ?? "";
}

function detectPosition(text: string): string | null {
  for (const entry of POSITIONS) {
    if (entry.phrases.some((phrase) => hasPhrase(text, phrase))) return entry.pos;
  }
  for (const [token, pos] of Object.entries(POS_TOKENS)) {
    if (hasPhrase(text, token)) return pos;
  }
  return null;
}

function detectTeam(text: string, teams: SearchTeam[]): SearchTeam | null {
  const ranked = [...teams].sort((a, b) => b.name.length - a.name.length);
  for (const team of ranked) {
    const name = team.name.toLowerCase();
    const nick = name.split(" ").at(-1) ?? "";
    if (hasPhrase(text, team.abbr.toLowerCase()) || hasPhrase(text, name) || (nick.length > 3 && hasPhrase(text, nick))) return team;
  }
  if (hasPhrase(text, "sixers") || hasPhrase(text, "76ers")) return teams.find((team) => team.abbr === "PHI") ?? null;
  if (hasPhrase(text, "blazers")) return teams.find((team) => team.abbr === "POR") ?? null;
  if (hasPhrase(text, "wolves")) return teams.find((team) => team.abbr === "MIN") ?? null;
  return null;
}

function detectSeason(text: string): string | null {
  const full = text.match(/\b(20\d{2})\s*[-/]\s*(\d{2})\b/);
  if (full) return full[1];
  const year = text.match(/\b(20\d{2})\b/);
  if (year && Number(year[1]) >= 1996 && Number(year[1]) <= Math.max(NBA_DESK_SEASON, new Date().getFullYear())) return year[1];
  return null;
}

function detectSplit(text: string): SeasonSplit | null {
  if (/\b(?:playoffs|postseason|post season|ps)\b/.test(text)) return "ps";
  if (/\b(?:regular season|regular-season|rs)\b/.test(text)) return "rs";
  return null;
}

function detectSort(text: string, metrics: FoundMetric[]): { sort: string; dir: "asc" | "desc" } | null {
  const key = metrics[0]?.key;
  if (!key || key === "net" || key === "off" || key === "def") return null;
  if (/\b(?:lowest|worst)\b/.test(text)) return { sort: key, dir: "asc" };
  if (/\b(?:highest|best|most|sorted by|sort by|leaders?)\b/.test(text)) return { sort: key, dir: "desc" };
  return null;
}

function playerNeedles(player: PlayerRow): string[] {
  const name = normalizeSearchText(player.name);
  const compact = compactSearchText(player.name);
  const parts = name.split(/\s+/);
  return [name, compact, parts.at(-1) ?? name, parts[0] ?? name].filter((needle, index, all) => needle && all.indexOf(needle) === index);
}

export function findPlayers(text: string, players: PlayerRow[]): PlayerRow[] {
  const hits: PlayerRow[] = [];
  const add = (player: PlayerRow | undefined) => {
    if (player && !hits.some((row) => row.id === player.id)) hits.push(player);
  };
  for (const [nick, full] of Object.entries(NICKNAMES)) {
    if (hasPhrase(text, nick)) {
      add(players.find((player) => compactSearchText(player.name) === compactSearchText(full) || normalizeSearchText(player.name) === full));
    }
  }
  const ranked = [...players].sort((a, b) => b.name.length - a.name.length);
  for (const player of ranked) {
    if (playerNeedles(player).some((needle) => needle.length > 2 && hasPhrase(text, needle))) add(player);
  }
  if (!hits.length) {
    const partial = text.replace(/\b(?:compare|versus|vs|and|the|a|an|show|me|please)\b/g, " ").replace(/\s+/g, " ").trim();
    if (partial.length >= 3) {
      for (const player of players) {
        if (playerMatchesQuery(player, partial)) add(player);
      }
    }
  }
  return hits;
}

function nbaSignal(text: string, context: SearchContext): boolean {
  if (findPlayers(text, context.players).length) return true;
  if (detectTeam(text, context.teams)) return true;
  if (findMetrics(text, context.metrics).length) return true;
  if (detectPosition(text)) return true;
  return /\b(?:nba|lineup|lineups|wowy|on\/off|on off|query lab|power rankings?|rank(?:ed|ing)?|matchups?|games|player|players|team|teams|profile|compare|versus|vs)\b/.test(text);
}

function detectRank(text: string): number | null {
  const match = text.match(/\b(?:rank(?:ed|ing)?|number)\s*#?\s*(\d{1,2})\b/) ?? text.match(/(?:^|\s)#(\d{1,2})(?:\s|$)/);
  if (!match) return null;
  const rank = Number(match[1]);
  return rank >= 1 && rank <= 30 ? rank : null;
}

function offTopic(text: string): boolean {
  return OFF_TOPIC.some((phrase) => text.includes(phrase));
}

export function parseNbaQuery(input: string, context: SearchContext): ParsedQuery {
  const text = normalizeQuery(input);
  const state: QueryState = { ...NBA_QUERY_DEFAULT, rules: [] };
  const summary: string[] = [];
  const notes: string[] = [];
  if (!text) return { state, summary, notes, understood: false };

  if (/\busg%?\b|\busage rate\b|\busage\b/.test(text) && !context.metrics.some((metric) => metric.key === "usgPct")) {
    notes.push("Usage rate is not on this desk, so that part of the question was left out.");
  }

  const season = detectSeason(text);
  const split = detectSplit(text);
  if (season) state.season = season;
  if (split) state.split = split;
  if (season) summary.push(nbaSeasonLabel(Number(season)));
  if (split) summary.push(split === "ps" ? "Postseason" : "Regular season");

  const team = detectTeam(text, context.teams);
  if (team && !/\b(?:teams|rankings?)\b/.test(text)) {
    state.team = team.abbr;
    summary.push(team.abbr);
  }

  const pos = detectPosition(text);
  if (pos) {
    state.pos = pos;
    summary.push(pos === "C" ? "Centers" : pos === "G" ? "Guards" : "Forwards");
  }

  const mentioned = findMetrics(text, context.metrics);
  const metrics = mentioned.filter((metric) => metric.key !== "net" && metric.key !== "off" && metric.key !== "def");
  const rules: QueryRule[] = [];
  let claimedAfter = "";
  for (const found of metrics) {
    const metric = metricByKey(context.metrics, found.key);
    if (!metric) {
      notes.push(`${labelFor(metric, found.key)} is not a Query Lab filter.`);
      claimedAfter = "";
      continue;
    }
    let before = clauseBefore(text, found, mentioned);
    if (claimedAfter && before.startsWith(claimedAfter)) before = before.slice(claimedAfter.length).trim();
    const after = clauseAfter(text, found, mentioned);
    const relativeBefore = relativeRule(before, metric, context.players);
    const beforeNumeric = relativeBefore ? null : numericRule(before, metric);
    const afterNumeric = relativeBefore || beforeNumeric ? null : numericRuleAfter(after, metric);
    const numeric = beforeNumeric ?? afterNumeric;
    const relative = relativeBefore ?? (numeric ? null : relativeLead(after, metric, context.players));
    claimedAfter = afterNumeric ? leadingClaim(after) : "";
    if (relative) {
      rules.push({ id: `${found.key}-${rules.length + 1}`, metric: found.key, op: relative.op, value: relative.value });
      summary.push(relative.note);
    } else if (numeric) {
      rules.push({ id: `${found.key}-${rules.length + 1}`, metric: found.key, op: numeric.op, value: numeric.value });
      summary.push(`${labelFor(metric, found.key)} ${numeric.op === "gt" ? ">" : numeric.op === "gte" ? ">=" : numeric.op === "lt" ? "<" : numeric.op === "lte" ? "<=" : "="} ${numeric.value}`);
    } else {
      rules.push({ id: `${found.key}-${rules.length + 1}`, metric: found.key, op: "gte", value: "" });
      summary.push(labelFor(metric, found.key));
    }
  }
  state.rules = rules;

  const sort = detectSort(text, mentioned);
  if (sort && metricByKey(context.metrics, sort.sort)) {
    const metric = metricByKey(context.metrics, sort.sort);
    state.sort = sort.sort;
    state.dir = /\b(?:lowest|worst)\b/.test(text) ? "asc" : metric?.higherBetter === false && /\b(?:best|highest)\b/.test(text) ? "asc" : sort.dir;
    if (/\blowest\b/.test(text)) state.dir = "asc";
    summary.push(`Sorted by ${labelFor(metric, sort.sort)}`);
  } else if (rules[0]) {
    state.sort = rules[0].metric;
    const metric = metricByKey(context.metrics, rules[0].metric);
    state.dir = metric?.higherBetter === false ? "asc" : "desc";
  }

  const top = text.match(/\btop\s*(\d+)\b/);
  if (top && !text.includes("%")) state.limit = top[1];

  const understood = Boolean(pos || team || rules.length || sort || season || split || metrics.length);
  return { state, summary, notes, understood };
}

function queryHref(state: QueryState): string {
  const params = new URLSearchParams();
  if (state.season) params.set("season", state.season);
  if (state.split) params.set("split", state.split);
  if (state.team !== "ALL") params.set("team", state.team);
  if (state.pos !== "ALL") params.set("pos", state.pos);
  if (state.minGames) params.set("gp", state.minGames);
  if (state.minFloor) params.set("floor", state.minFloor);
  params.set("sort", state.sort);
  params.set("dir", state.dir);
  if (state.limit) params.set("limit", state.limit);
  const active = state.rules.filter((rule) => rule.value.trim());
  if (!active.length) params.set("rules", "none");
  for (const rule of active) params.append("rule", `${rule.metric}:${rule.op}:${rule.value.trim()}`);
  return `/nba/query?${params.toString()}`;
}

function applyParsed(context: SearchContext, state: QueryState): PlayerRow[] {
  const minGames = Number(state.minGames);
  const minFloor = Number(state.minFloor);
  const filtered = appeared(context.players).filter((player) => {
    if (state.team !== "ALL" && player.team !== state.team) return false;
    if (state.pos !== "ALL" && player.pos !== state.pos) return false;
    if (Number.isFinite(minGames) && (player.values.gp ?? 0) < minGames) return false;
    if (Number.isFinite(minFloor) && (player.values.min ?? 0) < minFloor) return false;
    return state.rules.every((rule) => {
      const metric = metricByKey(context.metrics, rule.metric);
      if (!metric) return true;
      const targetNumber = Number(rule.value);
      if (!Number.isFinite(targetNumber)) return true;
      const target = metric.kind === "pct" ? targetNumber / 100 : targetNumber;
      const actual = player.values[metric.key] ?? 0;
      if (rule.op === "gte") return actual >= target;
      if (rule.op === "lte") return actual <= target;
      if (rule.op === "gt") return actual > target;
      if (rule.op === "lt") return actual < target;
      return actual === target;
    });
  });
  const dir = state.dir === "asc" ? 1 : -1;
  const sorted = [...filtered].sort((a, b) => ((a.values[state.sort] ?? 0) - (b.values[state.sort] ?? 0)) * dir);
  const limit = Number(state.limit);
  return Number.isFinite(limit) && limit > 0 ? sorted.slice(0, limit) : sorted;
}

export function answerNbaSearch(input: string, context: SearchContext): HomeAnswer {
  const text = normalizeQuery(input);
  if (!text) return { kind: "idle" };

  const players = findPlayers(text, context.players);
  const team = detectTeam(text, context.teams);
  const metrics = findMetrics(text, context.metrics);
  const signal = nbaSignal(text, context);

  if (offTopic(text) && !metrics.length && !/\b(?:compare|lineup|wowy|query lab|power ranking)/.test(text) && players.length === 0) {
    return { kind: "reject", message: REJECT, examples: SEARCH_EXAMPLES };
  }
  if (!signal) return { kind: "reject", message: REJECT, examples: SEARCH_EXAMPLES };

  if (/\bpower rankings?\b/.test(text) || text === "rankings") {
    return { kind: "shortcut", title: "Power Rankings", href: "/teams", blurb: "Team Power Rankings are ordered purely by Net Rating." };
  }
  if (/\bquery lab\b/.test(text)) {
    return { kind: "shortcut", title: "NBA Query Lab", href: "/nba/query", blurb: "Open the rate and efficiency Query Lab." };
  }
  if (/\b(?:games|matchups?)\b/.test(text) && !metrics.length && !players.length) {
    return { kind: "shortcut", title: "Games & Matchups", href: "/scores", blurb: "Open the recent slate and side-by-side previews." };
  }
  if (/\blineup data\b/.test(text) && !team && !players.length) {
    return { kind: "shortcut", title: "NBA Lineup Data", href: "/nba/lineups", blurb: "Open lineup groups, shared minutes, and On/Offs." };
  }

  if (/\b(?:compare|versus|vs)\b/.test(text) && players.length >= 2) {
    const pair = players.slice(0, 2);
    return {
      kind: "compare",
      title: `${pair[0].name} and ${pair[1].name}`,
      players: pair,
      href: `/compare?sport=nba&a=${pair[0].id}&b=${pair[1].id}`,
    };
  }

  if (/\b(?:lineups?|wowy|on\/off|on off)\b/.test(text)) {
    const club = team?.abbr ?? players[0]?.team ?? "DEN";
    const params = new URLSearchParams({ team: club, split: detectSplit(text) ?? "rs" });
    if (players.length) params.set("players", players.map((player) => player.id).join(","));
    const season = detectSeason(text);
    if (season) {
      params.set("from", nbaSeasonLabel(Number(season)));
      params.set("to", nbaSeasonLabel(Number(season)));
    }
    return {
      kind: "lineups",
      title: `${club} lineup data`,
      href: `/nba/lineups?${params.toString()}`,
      blurb: "Open NBA Lineup Data for this club, including on/off groups and On/Offs.",
    };
  }

  const teamBoard = /\b(?:teams|rankings?|net rating)\b/.test(text) && !players.length && (metrics.some((metric) => metric.key === "net" || metric.key === "off" || metric.key === "def") || /\bteams\b/.test(text));
  if (teamBoard) {
    const key = metrics.find((metric) => metric.key === "off" || metric.key === "def" || metric.key === "net")?.key ?? "net";
    const dir = key === "def" || /\blowest\b/.test(text) ? 1 : -1;
    const rows = [...context.teams].sort((a, b) => {
      const left = key === "off" ? a.off : key === "def" ? a.def : a.net;
      const right = key === "off" ? b.off : key === "def" ? b.def : b.net;
      return (left - right) * dir || a.name.localeCompare(b.name);
    });
    return { kind: "teams", title: key === "net" ? "Teams by Net Rating" : `Teams by ${key === "off" ? "Offense Rating" : "Defense Rating"}`, teams: rows.slice(0, 10) };
  }

  const rank = detectRank(text);
  if (rank && !players.length && !metrics.length) {
    const ordered = [...context.teams].sort((a, b) => (a.ranks.net ?? 99) - (b.ranks.net ?? 99) || b.net - a.net);
    const ranked = ordered.find((row) => row.ranks.net === rank) ?? ordered[rank - 1];
    if (ranked) return { kind: "teams", title: `${ranked.name} · Net Rating rank ${rank}`, teams: [ranked] };
  }

  if (team && !players.length && !metrics.length && !detectPosition(text)) {
    return { kind: "teams", title: team.name, teams: [team] };
  }

  const parsed = parseNbaQuery(text, context);
  const filterQuery = Boolean(parsed.state.rules.length || detectPosition(text) || (parsed.understood && metrics.length && !players.length));
  if (filterQuery) {
    const rows = applyParsed(context, parsed.state);
    const shown = [parsed.state.sort, ...parsed.state.rules.map((rule) => rule.metric), "ts", "pts36"]
      .filter((key, index, all) => all.indexOf(key) === index)
      .map((key) => metricByKey(context.metrics, key))
      .filter((metric): metric is MetricDef => Boolean(metric));
    return {
      kind: "query",
      title: "Matching players",
      players: rows,
      metrics: shown,
      href: queryHref(parsed.state),
      summary: parsed.summary,
      notes: parsed.notes,
    };
  }

  if (players.length) {
    return { kind: "players", title: players.length === 1 ? players[0].name : "Matching players", players: players.slice(0, 6) };
  }

  if (team) return { kind: "teams", title: team.name, teams: [team] };

  return { kind: "reject", message: REJECT, examples: SEARCH_EXAMPLES };
}
