"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { showMetric } from "@/lib/display";
import { PLAIN_LABELS } from "@/lib/labels";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";
import { parseNbaQuery, type SearchTeam } from "@/lib/nba-search";
import type { TeamPower } from "@/lib/nba-power";
import { NBA_DESK_SEASON, NBA_QUERY_FIRST_SEASON, nbaLatestSeason, nbaQueryFloors, nbaSeasonLabel, nbaSeasonYears } from "@/lib/season";
import { Download, Share2, SlidersHorizontal } from "lucide-react";
import Monogram from "@/components/Monogram";
import {
  applyQuery,
  emptyRule,
  QUERY_OPS,
  readQueryState,
  rowsToCsv,
  writeQueryState,
  type QueryRule,
  type QueryState,
} from "@/lib/query";
import { namedPlayers } from "@/lib/nba-roster";
import { queryResultKeys } from "@/lib/query-columns";
import type { AnalyticsPayload, MlbRole, Sport } from "@/lib/types";

type Preset = {
  id: string;
  label: string;
  blurb: string;
  state: QueryState;
};

const NBA_FLOORS = nbaQueryFloors(nbaLatestSeason());

const NBA_DEFAULT: QueryState = {
  team: "ALL",
  pos: "ALL",
  minGames: NBA_FLOORS.minGames,
  minFloor: NBA_FLOORS.minFloor,
  sort: "pts36",
  dir: "desc",
  limit: "25",
  rules: [],
  season: String(nbaLatestSeason()),
  seasonFrom: String(nbaLatestSeason()),
  split: "rs",
};

const NBA_PRESETS: Preset[] = [
  {
    id: "pace",
    label: "50/40/90 Pace",
    blurb: "Shooting splits at the 50/40/90 marks, with enough minutes to trust the rates.",
    state: {
      ...NBA_DEFAULT,
      sort: "ts",
      rules: [
        { id: "p1", metric: "fgPct", op: "gte", value: "50" },
        { id: "p2", metric: "fg3Pct", op: "gte", value: "40" },
        { id: "p3", metric: "ftPct", op: "gte", value: "90" },
      ],
    },
  },
  {
    id: "threed",
    label: "3&D Wings",
    blurb: "Wings with three-point volume and useful stocks.",
    state: {
      ...NBA_DEFAULT,
      pos: "F",
      sort: "fg3a36",
      rules: [
        { id: "d1", metric: "fg3a36", op: "gte", value: "6" },
        { id: "d2", metric: "stocks36", op: "gte", value: "1.6" },
        { id: "d3", metric: "ts", op: "gte", value: "54" },
      ],
    },
  },
  {
    id: "lowtov",
    label: "Low-TOV Creators",
    blurb: "Playmakers who keep turnovers down.",
    state: {
      ...NBA_DEFAULT,
      sort: "ast36",
      rules: [
        { id: "t1", metric: "ast36", op: "gte", value: "5" },
        { id: "t2", metric: "tovPct", op: "lte", value: "12" },
      ],
    },
  },
  {
    id: "ftr",
    label: "High-FTR Slashers",
    blurb: "Drivers who get to the line often.",
    state: {
      ...NBA_DEFAULT,
      sort: "ftr",
      rules: [
        { id: "f1", metric: "ftr", op: "gte", value: "30" },
        { id: "f2", metric: "fta36", op: "gte", value: "4" },
      ],
    },
  },
  {
    id: "creators",
    label: "High-efficiency creators",
    blurb: "Efficient scoring, a strong assist rate, and a clean assist-to-turnover ratio.",
    state: {
      ...NBA_DEFAULT,
      sort: "ast36",
      rules: [
        { id: "c1", metric: "ts", op: "gte", value: "58" },
        { id: "c2", metric: "ast36", op: "gte", value: "6.5" },
        { id: "c3", metric: "astTo", op: "gte", value: "2" },
      ],
    },
  },
  {
    id: "wings",
    label: "Three-point defensive wings",
    blurb: "Forwards with a three-point lean, useful stocks, and enough minutes to trust the rates.",
    state: {
      ...NBA_DEFAULT,
      pos: "F",
      minFloor: "22",
      sort: "stocks36",
      rules: [
        { id: "w1", metric: "tpar", op: "gte", value: "28" },
        { id: "w2", metric: "stocks36", op: "gte", value: "1.6" },
        { id: "w3", metric: "ts", op: "gte", value: "54" },
      ],
    },
  },
  {
    id: "hubs",
    label: "Playmaking hubs",
    blurb: "Potential assists, assist rate, and defensive rebound percentage for hub creators.",
    state: {
      ...NBA_DEFAULT,
      sort: "potAst36",
      rules: [
        { id: "h1", metric: "potAst36", op: "gte", value: "9" },
        { id: "h2", metric: "ast36", op: "gte", value: "6" },
        { id: "h3", metric: "drbPct", op: "gte", value: "22" },
      ],
    },
  },
  {
    id: "rims",
    label: "Rim protectors",
    blurb: "Rim difference and defended-shot difference from GOAT shot defense, with blocks per 36 from the box line.",
    state: {
      ...NBA_DEFAULT,
      sort: "rimDiff",
      dir: "asc",
      rules: [
        { id: "r1", metric: "rimDiff", op: "lte", value: "-4" },
        { id: "r2", metric: "dfgDiff", op: "lte", value: "-2" },
        { id: "r3", metric: "blk36", op: "gte", value: "1.6" },
      ],
    },
  },
];

const HITTER_DEFAULT: QueryState = {
  team: "ALL",
  pos: "ALL",
  minGames: "",
  minFloor: "400",
  sort: "ops",
  dir: "desc",
  limit: "25",
  rules: [],
  role: "hitters",
};

const PITCHER_DEFAULT: QueryState = {
  team: "ALL",
  pos: "ALL",
  minGames: "",
  minFloor: "80",
  sort: "eraPlus",
  dir: "desc",
  limit: "25",
  rules: [],
  role: "pitchers",
};

const MLB_PRESETS: Preset[] = [
  {
    id: "hitters",
    label: "High-wOBA disciplined hitters",
    blurb: "Strong on-base damage, a healthy walk rate, and a strikeout rate that stays in check.",
    state: {
      ...HITTER_DEFAULT,
      sort: "woba",
      rules: [
        { id: "h1", metric: "woba", op: "gte", value: ".340" },
        { id: "h2", metric: "bbPct", op: "gte", value: "9" },
        { id: "h3", metric: "kPct", op: "lte", value: "22" },
      ],
    },
  },
  {
    id: "arms",
    label: "Sub-3.50 FIP strikeout arms",
    blurb: "Pitchers with a FIP at or under 3.50 and enough strikeouts per nine innings.",
    state: {
      ...PITCHER_DEFAULT,
      sort: "fip",
      dir: "asc",
      rules: [
        { id: "p1", metric: "fip", op: "lte", value: "3.50" },
        { id: "p2", metric: "k9", op: "gte", value: "9" },
      ],
    },
  },
];

export default function QueryLab({ sport }: { sport: Sport }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const fallback = sport === "nba" ? NBA_DEFAULT : params.get("role") === "pitchers" ? PITCHER_DEFAULT : HITTER_DEFAULT;
  const [state, setState] = useState<QueryState>(() => readQueryState(params, fallback));
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [natural, setNatural] = useState("");
  const [applied, setApplied] = useState<string[]>([]);
  const [naturalNote, setNaturalNote] = useState("");
  const [searchTeams, setSearchTeams] = useState<SearchTeam[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const deskSeason = data?.deskSeason ?? NBA_DESK_SEASON;
  const seasons = nbaSeasonYears(NBA_QUERY_FIRST_SEASON, deskSeason).slice().reverse();
  const seasonFrom = state.seasonFrom || state.season || String(nbaLatestSeason());
  const seasonTo = state.season || String(nbaLatestSeason());

  const role: MlbRole = state.role === "pitchers" ? "pitchers" : "hitters";
  const metricLabel = (metric: { key: string; label: string; sample?: boolean }) => {
    const base = PLAIN_LABELS[metric.key] ?? metric.label;
    return `${base}${metric.sample ? " · Sample" : ""}`;
  };

  useEffect(() => {
    const next = new URLSearchParams({ sport });
    if (sport === "mlb") next.set("role", role);
    if (sport === "nba") {
      next.set("season", state.season || String(nbaLatestSeason()));
      next.set("from", state.seasonFrom || state.season || String(nbaLatestSeason()));
      next.set("to", state.season || String(nbaLatestSeason()));
      next.set("split", state.split === "ps" ? "ps" : "rs");
    }
    setData(null);
    fetch(`/api/analytics?${next}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Could not load the query desk");
        return r.json();
      })
      .then((payload: AnalyticsPayload) => {
        setData({ ...payload, players: namedPlayers(payload.players ?? []) });
        const keys = new Set(payload.queryMetrics.map((metric) => metric.key));
        setState((current) => ({
          ...current,
          sort: keys.has(current.sort) ? current.sort : payload.queryMetrics[0]?.key ?? current.sort,
          rules: current.rules.filter((rule) => keys.has(rule.metric)),
        }));
        setError("");
      })
      .catch((err: Error) => setError(err.message));
  }, [sport, role, state.season, state.seasonFrom, state.split]);

  useEffect(() => {
    if (sport !== "nba" || !data?.careerWarming) return;
    const timer = window.setTimeout(() => {
      const next = new URLSearchParams({
        sport: "nba",
        season: state.season || String(nbaLatestSeason()),
        from: state.seasonFrom || state.season || String(nbaLatestSeason()),
        to: state.season || String(nbaLatestSeason()),
        split: state.split === "ps" ? "ps" : "rs",
        warm: "1",
      });
      fetch(`/api/analytics?${next}`)
        .then((response) => response.json())
        .then((payload: AnalyticsPayload) => setData({ ...payload, players: namedPlayers(payload.players ?? []) }))
        .catch(() => undefined);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [sport, data?.careerWarming, data?.players.length, state.season, state.seasonFrom, state.split]);

  useEffect(() => {
    if (sport !== "nba") return;
    fetch(`/api/power?season=${nbaSeasonLabel(nbaLatestSeason())}`)
      .then((response) => response.json() as Promise<{ teams: TeamPower[] }>)
      .then((payload) => setSearchTeams(payload.teams.map((team) => ({
        abbr: team.abbr,
        name: team.name,
        net: team.net,
        off: team.off,
        def: team.def,
        ranks: team.ranks,
      }))))
      .catch(() => setSearchTeams([]));
  }, [sport]);

  useEffect(() => {
    const query = writeQueryState(state, sport === "mlb", sport === "nba");
    const next = query ? `${pathname}?${query}` : pathname;
    router.replace(next, { scroll: false });
  }, [state, pathname, router, sport]);

  const metrics = data?.queryMetrics ?? [];
  const teams = useMemo(() => Array.from(new Set(data?.players.map((p) => p.team) ?? [])).sort(), [data]);
  const positions = useMemo(() => Array.from(new Set(data?.players.map((p) => p.pos) ?? [])).sort(), [data]);
  const floorKey = sport === "nba" ? "min" : role === "pitchers" ? "ip" : "pa";
  const gamesKey = sport === "nba" ? "gp" : "g";
  const matched = useMemo(
    () => (data ? applyQuery(data.players, metrics, { ...state, limit: "" }, floorKey, gamesKey) : []),
    [data, metrics, state, floorKey, gamesKey],
  );
  const [visibleCount, setVisibleCount] = useState(25);
  const rows = matched.slice(0, visibleCount);

  const resultMetrics = useMemo(() => {
    const unique = queryResultKeys(state.sort, state.rules.map((rule) => rule.metric), sport, role);
    return unique.map((key) => {
      if (key === "min") return { key: "min", label: "MPG", digits: 1, kind: "num" as const, higherBetter: true };
      return metrics.find((metric) => metric.key === key);
    }).filter((metric): metric is NonNullable<typeof metric> => Boolean(metric));
  }, [metrics, state, sport, role]);

  function update(patch: Partial<QueryState>) {
    setState((current) => ({ ...current, ...patch }));
  }

  function setRole(next: MlbRole) {
    const base = next === "pitchers" ? PITCHER_DEFAULT : HITTER_DEFAULT;
    setState({ ...base, role: next });
  }

  function applyPreset(preset: Preset) {
    setState({
      ...preset.state,
      season: state.season,
      seasonFrom: state.seasonFrom,
      split: state.split,
      rules: preset.state.rules.map((rule) => ({ ...rule })),
    });
  }

  async function applyNatural(text: string) {
    const query = text.trim();
    setNatural(query);
    if (!query || sport !== "nba") return;
    const season = state.season || String(nbaLatestSeason());
    const from = state.seasonFrom || season;
    const split = state.split === "ps" ? "ps" : "rs";
    let payload = data;
    const preview = parseNbaQuery(query, {
      players: payload?.players ?? [],
      teams: searchTeams,
      metrics: payload?.queryMetrics ?? [],
    });
    const namedSeason = preview.summary.some((item) => /^\d{4}-\d{2}$/.test(item));
    const allSeasons = /\ball seasons\b|\bfull career\b|\bback to 1996\b/.test(query.toLowerCase());
    const since2020 = /\bsince 2020\b|\bback to 2020\b/.test(query.toLowerCase());
    const nextFrom = allSeasons ? String(NBA_QUERY_FIRST_SEASON) : since2020 ? "2020" : namedSeason ? preview.state.season || season : from;
    const nextSeason = allSeasons || since2020 ? String(deskSeason) : namedSeason ? preview.state.season || season : season;
    const nextSplit = preview.state.split === "ps" ? "ps" : "rs";
    if (!payload || String(payload.season ?? season) !== nextSeason || (payload.split ?? split) !== nextSplit || from !== nextFrom) {
      const params = new URLSearchParams({ sport: "nba", season: nextSeason, from: nextFrom, to: nextSeason, split: nextSplit });
      payload = await fetch(`/api/analytics?${params}`).then((response) => response.json()) as AnalyticsPayload;
      payload = { ...payload, players: namedPlayers(payload.players ?? []) };
      setData(payload);
    }
    const parsed = parseNbaQuery(query, {
      players: payload.players,
      teams: searchTeams,
      metrics: payload.queryMetrics,
    });
    if (!parsed.understood) {
      setApplied([]);
      setNaturalNote("NBA Query Lab could not map that sentence to its filters. Try a position, a rate, or one of the examples.");
      return;
    }
    setState({
      ...parsed.state,
      season: nextSeason,
      seasonFrom: nextFrom,
      split: nextSplit,
      minGames: parsed.state.minGames || NBA_DEFAULT.minGames,
      minFloor: parsed.state.minFloor || NBA_DEFAULT.minFloor,
      limit: parsed.state.limit || NBA_DEFAULT.limit,
    });
    setApplied(parsed.summary);
    setNaturalNote(parsed.notes.join(" "));
  }

  function clearNatural() {
    setNatural("");
    setApplied([]);
    setNaturalNote("");
    setState({ ...NBA_DEFAULT, rules: [] });
  }

  function updateRule(id: string, patch: Partial<QueryRule>) {
    setState((current) => ({
      ...current,
      rules: current.rules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule)),
    }));
  }

  async function copyText(label: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(label);
    window.setTimeout(() => setCopied(""), 1600);
  }

  function downloadCsv() {
    const csv = rowsToCsv(matched, metrics, showMetric);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = sport === "nba" ? "pace-pitch-nba-query.csv" : `pace-pitch-mlb-${role}-query.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const presets = sport === "nba" ? NBA_PRESETS : MLB_PRESETS;
  const sampleInView = sport === "nba" && resultMetrics.some((metric) => metric.sample);
  const otherHref = "/nba/query";
  const otherLabel = "Open the NBA Query Lab";
  const activeFilters = state.rules.filter((rule) => rule.metric && rule.value.trim()).length;

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">{sport === "nba" ? "Hardwood desk" : "Ballpark desk"}</p>
          <h1>{sport === "nba" ? "NBA Query Lab" : "MLB Query Lab"}</h1>
          <p>
            {sport === "nba"
              ? "Stack stat rules, set a games and minutes floor, and keep the result on a shareable address."
              : "Stack stat rules, set a plate-appearance or innings floor, and keep the result on a shareable address."}
            {" "}Percent rules use percentage points, so 58 means 58%.
          </p>
        </div>
        {data && (
          <div>
            <span className={`statusline ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>
            <LastUpdated at={data.updatedAt} />
          </div>
        )}
      </div>
      {sport === "mlb" && (
        <p className="query-cross">
          <Link href={otherHref}>{otherLabel}</Link>
        </p>
      )}
        {sport === "nba" && matched.length >= 2 && (
          <p className="actions">
            <Link className="btn" href={`/compare?sport=nba&a=${matched[0].id}&b=${matched[1].id}`}>Send top 2 to Compare</Link>
            <Link className="btn" href="/chart-lab">Plot in Chart Lab</Link>
          </p>
        )}
        {sport === "nba" && (
        <section className="query-top card" aria-label="Natural language Query Lab fill">
          <form
            className="site-search-form"
            onSubmit={(event) => {
              event.preventDefault();
              void applyNatural(natural);
            }}
          >
            <input
              value={natural}
              onChange={(event) => setNatural(event.target.value)}
              placeholder="centers with over a .20 ftr less than a .47 3pr"
              aria-label="Describe the Query Lab filters in plain English"
            />
            <button type="submit" className="btn primary">Fill filters</button>
          </form>
          <div className="query-chips" aria-label="Starter queries">
            {presets.slice(0, 4).map((preset) => (
              <button key={preset.id} type="button" className="chip" onClick={() => applyPreset(preset)}>{preset.label}</button>
            ))}
          </div>
          {(applied.length > 0 || naturalNote) && (
            <div className="applied-strip" role="status">
              <span>{applied.length ? applied.join(" · ") : naturalNote}</span>
              {applied.length > 0 && naturalNote ? <span className="muted">{naturalNote}</span> : null}
              <button type="button" className="btn" onClick={clearNatural}>Clear</button>
            </div>
          )}
        </section>
      )}
      {error && <p className="muted">{error}</p>}
      {sport === "mlb" && (
        <div className="preset-row" aria-label="Starter queries">
          {presets.map((preset) => (
            <button key={preset.id} type="button" className="preset" onClick={() => applyPreset(preset)}>
              <strong>{preset.label}</strong>
              <span>{preset.blurb}</span>
            </button>
          ))}
        </div>
      )}
      <button type="button" className="btn filter-toggle" aria-expanded={filtersOpen} onClick={() => setFiltersOpen((open) => !open)}>
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filters ({activeFilters} active)
      </button>
      {filtersOpen && (
      <section className="card query-card">
        <div className="toolbar">
          {sport === "mlb" && (
            <>
              <button type="button" className={`chip ${role === "hitters" ? "on" : ""}`} aria-pressed={role === "hitters"} onClick={() => setRole("hitters")}>Hitters</button>
              <button type="button" className={`chip ${role === "pitchers" ? "on" : ""}`} aria-pressed={role === "pitchers"} onClick={() => setRole("pitchers")}>Pitchers</button>
            </>
          )}
          {sport === "nba" && (
            <>
              <label className="season-select">
                <span>From</span>
                <select
                  value={seasonFrom}
                  onChange={(e) => {
                    const next = e.target.value;
                    update({ seasonFrom: next, season: Number(next) > Number(seasonTo) ? next : seasonTo });
                  }}
                  aria-label="First season"
                >
                  {seasons.map((season) => <option key={season} value={String(season)}>{nbaSeasonLabel(season)}</option>)}
                </select>
              </label>
              <label className="season-select">
                <span>To</span>
                <select
                  value={seasonTo}
                  onChange={(e) => {
                    const next = e.target.value;
                    update({ season: next, seasonFrom: Number(next) < Number(seasonFrom) ? next : seasonFrom });
                  }}
                  aria-label="Last season"
                >
                  {seasons.map((season) => <option key={season} value={String(season)}>{nbaSeasonLabel(season)}</option>)}
                </select>
              </label>
              <button type="button" className="btn" onClick={() => update({ seasonFrom: String(NBA_QUERY_FIRST_SEASON), season: String(deskSeason) })}>All seasons</button>
              <button type="button" className="btn" onClick={() => update({ seasonFrom: "2020", season: String(Math.min(deskSeason, 2027)) })}>2020–27</button>
              <div className="desk" role="group" aria-label="Regular season or postseason">
                <button type="button" className={state.split !== "ps" ? "on" : ""} aria-pressed={state.split !== "ps"} onClick={() => update({ split: "rs" })}>RS</button>
                <button type="button" className={state.split === "ps" ? "on" : ""} aria-pressed={state.split === "ps"} onClick={() => update({ split: "ps" })}>PS</button>
              </div>
            </>
          )}
          <select value={state.team} onChange={(e) => update({ team: e.target.value })} aria-label="Filter by club">
            <option value="ALL">All clubs</option>
            {teams.map((team) => <option key={team}>{team}</option>)}
          </select>
          <select value={state.pos} onChange={(e) => update({ pos: e.target.value })} aria-label="Filter by position">
            <option value="ALL">All positions</option>
            {positions.map((pos) => <option key={pos}>{pos}</option>)}
          </select>
          {sport === "nba" && (
            <label className="floor">
              Min games
              <input value={state.minGames} onChange={(e) => update({ minGames: e.target.value })} inputMode="decimal" aria-label="Minimum games" />
            </label>
          )}
          <label className="floor">
            {sport === "nba" ? "Min minutes" : role === "pitchers" ? "Min innings" : "Min plate appearances"}
            <input value={state.minFloor} onChange={(e) => update({ minFloor: e.target.value })} inputMode="decimal" aria-label="Minimum playing time" />
          </label>
          <select value={state.sort} onChange={(e) => update({ sort: e.target.value })} aria-label="Sort column">
            {metrics.map((metric) => <option key={metric.key} value={metric.key}>Sort: {metricLabel(metric)}</option>)}
          </select>
          {sport === "nba" && <MetricTooltip id={state.sort} label={PLAIN_LABELS[state.sort] ?? state.sort} />}
          <select value={state.dir} onChange={(e) => update({ dir: e.target.value === "asc" ? "asc" : "desc" })} aria-label="Sort direction">
            <option value="desc">High to low</option>
            <option value="asc">Low to high</option>
          </select>
          <select value={state.limit} onChange={(e) => update({ limit: e.target.value })} aria-label="Result limit">
            <option value="10">Top 10</option>
            <option value="25">Top 25</option>
            <option value="50">Top 50</option>
            <option value="100">Top 100</option>
            <option value="">All matches</option>
          </select>
        </div>
        <div className="rule-stack">
          {state.rules.map((rule, index) => (
            <div className="rule" key={rule.id}>
              <span className="rule-index">{index + 1}</span>
              <select value={rule.metric} onChange={(e) => updateRule(rule.id, { metric: e.target.value })} aria-label={`Rule ${index + 1} metric`}>
                {metrics.map((metric) => <option key={metric.key} value={metric.key}>{metricLabel(metric)}</option>)}
              </select>
              {sport === "nba" && <MetricTooltip id={rule.metric} compact />}
              <select value={rule.op} onChange={(e) => updateRule(rule.id, { op: e.target.value as QueryRule["op"] })} aria-label={`Rule ${index + 1} operator`}>
                {QUERY_OPS.map((op) => <option key={op.id} value={op.id}>{op.label}</option>)}
              </select>
              <input value={rule.value} onChange={(e) => updateRule(rule.id, { value: e.target.value })} inputMode="decimal" aria-label={`Rule ${index + 1} value`} />
              <button type="button" className="btn" onClick={() => update({ rules: state.rules.filter((item) => item.id !== rule.id) })}>Remove</button>
            </div>
          ))}
          <button
            type="button"
            className="btn"
            onClick={() => update({ rules: [...state.rules, emptyRule(metrics[0]?.key ?? state.sort)] })}
          >
            Add a rule
          </button>
        </div>
      </section>
      )}
      <div className="actions">
        <button type="button" className="btn primary" onClick={() => copyText("link", window.location.href)}><Share2 size={15} aria-hidden="true" /> Copy share link</button>
        <button type="button" className="btn" onClick={() => copyText("csv", rowsToCsv(matched, metrics, showMetric))}><Download size={15} aria-hidden="true" /> Copy CSV</button>
        <button type="button" className="btn" onClick={downloadCsv}><Download size={15} aria-hidden="true" /> Download CSV</button>
        {copied && <span className="muted">{copied === "link" ? "Share link copied." : "CSV copied."}</span>}
      </div>
      <section className="panel" style={{ marginTop: 16 }}>
        {sport === "nba" && state.rules.some((rule) => rule.metric && rule.value.trim()) && (
          <div className="query-chips" aria-label="Active filters">
            {state.rules.filter((rule) => rule.metric && rule.value.trim()).map((rule) => (
              <span className="chip on" key={rule.id}>{metrics.find((metric) => metric.key === rule.metric)?.label ?? rule.metric} {rule.op} {rule.value}</span>
            ))}
          </div>
        )}
        <div className="section-label">
          <span>{data ? `Showing ${rows.length} of ${matched.length}` : "Loading players…"}</span>
          <span>{sport === "nba" ? "Rates and percentiles" : "Ballpark query ledger"}</span>
        </div>
        {data?.careerWarming && <p className="muted">Earlier career seasons are still loading. Current results are ready now.</p>}
        {sampleInView && <p className="sample-badge">Sample Tracking & Impact Dataset · tracking columns are illustrative, not official play-by-play</p>}
        <div className="tablewrap">
          <table>
            <caption>{sport === "nba" ? "NBA query results. Each row is one player-season. Player names open that season on the scouting ledger." : "MLB query results. Player names open the scouting ledger."}</caption>
            <thead>
              <tr>
                <th className="left" scope="col">Player</th>
                {sport === "nba" && <th scope="col">Season</th>}
                <th scope="col">Club</th>
                <th scope="col">Pos</th>
                {resultMetrics.map((metric) => (
                  <th key={metric.key} scope="col" className={state.rules.some((rule) => rule.metric === metric.key) || state.sort === metric.key ? "query-hit" : undefined}>
                    {sport === "nba" && metric.key !== "min" ? <MetricTooltip id={metric.key} label={metric.label} /> : metric.key === "min" ? <MetricTooltip id="min" label="MPG" /> : metricLabel(metric)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((player) => {
                const rowSeason = player.season ?? Number(seasonTo);
                const rowSplit = player.split ?? (state.split === "ps" ? "ps" : "rs");
                const href = sport === "nba"
                  ? `/player/nba/${player.id}?season=${rowSeason}&split=${rowSplit}`
                  : `/player/${sport}/${player.id}`;
                return (
                <tr key={`${player.id}-${rowSeason}-${rowSplit}`}>
                  <td className="left">
                    <Link href={href} className="who">
                      <Monogram name={player.name} team={player.team} />
                      <span>{player.name}</span>
                    </Link>
                  </td>
                  {sport === "nba" && <td><span className="season-mark">{nbaSeasonLabel(rowSeason)}</span></td>}
                  <td>{player.team}</td>
                  <td>{player.pos}</td>
                  {resultMetrics.map((metric) => (
                    <td className={state.rules.some((rule) => rule.metric === metric.key) || state.sort === metric.key ? "stat query-hit" : "stat"} key={metric.key}>{showMetric(metric, player.values[metric.key])}</td>
                  ))}
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {matched.length > rows.length && (
          <p><button type="button" className="btn" onClick={() => setVisibleCount((count) => count + 25)}>Load more</button></p>
        )}
        {data && rows.length === 0 && <p className="hint">No listed names clear every rule and floor.</p>}
      </section>
    </main>
  );
}
