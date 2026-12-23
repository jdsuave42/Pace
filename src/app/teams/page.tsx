"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { MetricSortLabel } from "@/components/MetricTooltip";
import { TEAM_METRIC_IDS } from "@/lib/metricGlossary";
import type { TeamPower } from "@/lib/nba-power";
import LastUpdated from "@/components/LastUpdated";

type SortKey = "net" | "off" | "def" | "pace" | "efg" | "tov" | "oreb" | "ftr" | "rim" | "glass" | "wins";

export default function TeamsPage() {
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [average, setAverage] = useState<TeamPower | null>(null);
  const [mode, setMode] = useState<"sample" | "live">("sample");
  const [modeLabel, setModeLabel] = useState("Sample Team Power Ratings");
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loadNote, setLoadNote] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("net");
  const [dir, setDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    fetch("/api/power")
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
  }, []);

  const rows = useMemo(() => {
    const sign = dir === "desc" ? -1 : 1;
    return [...teams].sort((a, b) => ((a[sortKey] - b[sortKey]) * sign) || a.name.localeCompare(b.name));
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
          }}>{label}</button>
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
          <p>Power Rankings are ordered purely by Net Rating, highest first. There is no composite formula. Click a column to sort by that figure; Rank stays the Net Rating rank. League rank sits beside each figure. No club logos.</p>
        </div>
        <div>
          <span className={`statusline ${mode === "live" ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <p className="actions">
        <Link className="btn" href="/teams/compare">Team vs Team</Link>
      </p>
      {loadNote ? <p className="livenote" role="status">{loadNote}</p> : null}
      <section className="panel">
        <div className="tablewrap">
          <table>
            <caption>Power Rankings ordered purely by Net Rating. The league-average row stays pinned at the top.</caption>
            <thead>
              <tr>
                <th>Rank</th>
                <th className="left">Team</th>
                {header("wins", "Record")}
                {header("net", "Net Rating")}
                {header("off", "Offense Rating")}
                {header("def", "Defense Rating")}
                {header("pace", "Pace")}
                {header("efg", "Shot Making")}
                {header("tov", "Turnover Rate")}
                {header("oreb", "Offensive Glass")}
                {header("ftr", "Free-Throw Rate")}
                {header("rim", "Rim FG%")}
                {header("glass", "Defensive Glass")}
              </tr>
            </thead>
            <tbody>
              {average && <PowerRow team={average} rank="—" pinned />}
              {rows.map((team) => <PowerRow key={team.abbr} team={team} rank={String(team.ranks.net)} />)}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function PowerRow({ team, rank, pinned }: { team: TeamPower; rank: string; pinned?: boolean }) {
  const cell = (key: "net" | "off" | "def" | "pace" | "efg" | "tov" | "oreb" | "ftr" | "rim" | "glass", digits = 1) => (
    <td className="stat">
      {Number.isFinite(team[key]) ? team[key].toFixed(digits) : "—"}
      {team.ranks[key] ? <small className="rank-inline"> {team.ranks[key]}</small> : null}
    </td>
  );
  return (
    <tr className={pinned ? "league-avg" : ""}>
      <td>{rank}</td>
      <td className="left">{pinned ? team.name : <Link href={`/teams/${team.abbr}`}>{team.abbr} · {team.name}</Link>}</td>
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
    </tr>
  );
}
