"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { MetricSortLabel } from "@/components/MetricTooltip";
import { ChevronDown, ChevronUp } from "lucide-react";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { TEAM_METRIC_IDS } from "@/lib/metricGlossary";
import { nbaSeasonLabel } from "@/lib/season";
import type { TeamPower } from "@/lib/nba-power";
import { formatLineupDelta, lineupDeltaTone } from "@/lib/lineup-delta";
import LastUpdated from "@/components/LastUpdated";

type SortKey = "net" | "off" | "def" | "pace" | "efg" | "tov" | "oreb" | "ftr" | "rim" | "glass" | "dtov" | "wins";

export default function TeamsPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening Teams…</p></main>}>
      <TeamsBoard />
    </Suspense>
  );
}

function TeamsBoard() {
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [average, setAverage] = useState<TeamPower | null>(null);
  const [mode, setMode] = useState<"sample" | "live">("sample");
  const [modeLabel, setModeLabel] = useState("Loading ratings…");
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loadNote, setLoadNote] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("net");
  const [dir, setDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    setTeams([]);
    fetch(`/api/power?${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[]; average: TeamPower; mode?: "sample" | "live"; modeLabel?: string; note?: string; updatedAt?: string }) => {
        setTeams(payload.teams ?? []);
        setAverage(payload.average);
        setMode(payload.mode === "live" ? "live" : "sample");
        setModeLabel(payload.modeLabel ?? "Sample Team Power Ratings");
        setUpdatedAt(payload.updatedAt);
        setLoadNote(payload.teams?.length ? "" : payload.note || "No teams loaded.");
      })
      .catch(() => {
        setTeams([]);
        setLoadNote("Team ratings could not be loaded. Refresh the page to try again.");
      });
  }, [seasonQuery]);

  const rows = useMemo(() => {
    const sign = dir === "desc" ? -1 : 1;
    return [...teams].sort((a, b) => {
      const left = Number.isFinite(a[sortKey]) ? a[sortKey] : (dir === "desc" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY);
      const right = Number.isFinite(b[sortKey]) ? b[sortKey] : (dir === "desc" ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY);
      return ((left - right) * sign) || a.name.localeCompare(b.name);
    });
  }, [teams, sortKey, dir]);

  function header(key: SortKey, label: string) {
    return (
      <th className={sortKey === key ? "sorted" : ""}>
        <MetricSortLabel id={TEAM_METRIC_IDS[key] ?? key}>
          <button type="button" onClick={() => {
            if (sortKey === key) setDir((value) => (value === "desc" ? "asc" : "desc"));
            else {
              setSortKey(key);
              setDir(key === "def" || key === "tov" ? "asc" : "desc");
            }
          }}>{label}{sortKey === key ? (dir === "desc" ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />) : null}</button>
        </MetricSortLabel>
      </th>
    );
  }

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Teams</h1>
          <p>{nbaSeasonLabel(season)} Power Rankings, ordered by Net Rating: points scored minus points allowed per 100 possessions. Click a column to sort by it; Rank stays the Net Rating rank, and the small number beside each figure is its league rank.</p>
        </div>
        <div>
          <span className={`statusline ${mode === "live" ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <p className="actions">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <Link className="btn" href={`/teams/compare?${seasonQuery}`}>Team vs Team</Link>
      </p>
      {loadNote ? <p className="livenote" role="status">{loadNote}</p> : null}
      <section className="panel teams-board">
        <div className="tablewrap">
          <table>
            <caption>Power Rankings ordered purely by Net Rating. The league-average row stays pinned at the top.</caption>
            <thead>
              <tr>
                <th>Rank</th>
                <th className="left">Team</th>
                {header("wins", "Record")}
                {header("net", "NET")}
                {header("off", "ORTG")}
                {header("def", "DRTG")}
                {header("pace", "PACE")}
                {header("efg", "eFG%")}
                {header("tov", "TOV%")}
                {header("oreb", "OREB%")}
                {header("ftr", "FTR")}
                {header("rim", "Rim FG%")}
                {header("glass", "DREB%")}
                {header("dtov", "dTOV")}
              </tr>
            </thead>
            <tbody>
              {average && <PowerRow team={average} rank="—" pinned seasonQuery={seasonQuery} />}
              {rows.map((team) => <PowerRow key={team.abbr} team={team} rank={String(team.ranks.net)} seasonQuery={seasonQuery} />)}
            </tbody>
          </table>
        </div>
        <div className="team-cards" aria-label="Power Rankings as cards">
          <label className="team-cards-sort">
            <span>Sort by</span>
            <select value={sortKey} onChange={(event) => {
              const key = event.target.value as SortKey;
              setSortKey(key);
              setDir(key === "def" || key === "tov" ? "asc" : "desc");
            }}>
              {SORT_OPTIONS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <ol>
            {rows.map((team) => <TeamCard key={team.abbr} team={team} seasonQuery={seasonQuery} />)}
          </ol>
          {average ? <p className="muted team-cards-avg">League average: NET {fmtSigned(average.net)} · ORTG {fmt(average.off)} · DRTG {fmt(average.def)} · PACE {fmt(average.pace)}</p> : null}
        </div>
      </section>
    </main>
  );
}

const SORT_OPTIONS: [SortKey, string][] = [
  ["net", "Net Rating"], ["wins", "Record"], ["off", "Offense (ORTG)"], ["def", "Defense (DRTG)"], ["pace", "Pace"],
  ["efg", "eFG%"], ["tov", "TOV%"], ["oreb", "OREB%"], ["ftr", "FTR"], ["rim", "Rim FG%"], ["glass", "DREB%"],
];

function fmt(value: number, digits = 1) {
  return Number.isFinite(value) ? value.toFixed(digits) : "—";
}

function fmtSigned(value: number) {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

function TeamCard({ team, seasonQuery }: { team: TeamPower; seasonQuery: string }) {
  const tone = Number.isFinite(team.net) ? (team.net > 0 ? "better" : team.net < 0 ? "worse" : "") : "";
  const stat = (label: string, key: "off" | "def" | "pace" | "efg") => (
    <span>
      <small>{label}</small>
      <b>{fmt(team[key])}</b>
      {team.ranks[key] ? <i>#{team.ranks[key]}</i> : null}
    </span>
  );
  return (
    <li>
      <Link className="team-card" href={`/teams/${team.abbr}?${seasonQuery}`}>
        <span className="team-card-rank">{team.ranks.net || "—"}</span>
        <span className="team-card-name">
          <strong>{team.name}</strong>
          <small>{team.abbr} · {team.record}</small>
        </span>
        <span className={`team-card-net signed ${tone}`}>
          <small>NET</small>
          {fmtSigned(team.net)}
        </span>
        <span className="team-card-stats">
          {stat("ORTG", "off")}
          {stat("DRTG", "def")}
          {stat("PACE", "pace")}
          {stat("eFG%", "efg")}
        </span>
      </Link>
    </li>
  );
}

function PowerRow({ team, rank, pinned, seasonQuery }: { team: TeamPower; rank: string; pinned?: boolean; seasonQuery: string }) {
  const cell = (key: "net" | "off" | "def" | "pace" | "efg" | "tov" | "oreb" | "ftr" | "rim" | "glass", digits = 1) => (
    <td className="stat">
      {Number.isFinite(team[key]) ? team[key].toFixed(digits) : "—"}
      {team.ranks[key] ? <small className="rank-inline"> {team.ranks[key]}</small> : null}
    </td>
  );
  const dtov = Number.isFinite(team.dtov) ? formatLineupDelta(team.dtov) : "—";
  const dtovTone = Number.isFinite(team.dtov) ? lineupDeltaTone("dtov", team.dtov) : "flat";
  return (
    <tr className={pinned ? "league-avg" : ""}>
      <td>{rank}</td>
      <td className="left">{pinned ? team.name : <Link href={`/teams/${team.abbr}?${seasonQuery}`}>{team.abbr} · {team.name}</Link>}</td>
      <td>{team.record}</td>
      {cell("net")}
      {cell("off")}
      {cell("def")}
      {cell("pace")}
      {cell("efg")}
      {cell("tov")}
      {cell("oreb")}
      {cell("ftr")}
      {cell("rim")}
      {cell("glass")}
      <td className="stat">
        <span className={`signed ${dtovTone}`}>{dtov}</span>
        {team.ranks.dtov ? <small className="rank-inline"> {team.ranks.dtov}</small> : null}
      </td>
    </tr>
  );
}
