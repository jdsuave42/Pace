"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useDepth } from "@/lib/depth";
import type { TeamPower } from "@/lib/nba-power";

type SortKey = "net" | "off" | "def" | "pace" | "efg" | "tov" | "oreb" | "ftr" | "rim" | "glass" | "wins";

export default function TeamsPage() {
  const { mode } = useDepth();
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [average, setAverage] = useState<TeamPower | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>("net");
  const [dir, setDir] = useState<"asc" | "desc">("desc");

  useEffect(() => {
    fetch("/api/power")
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[]; average: TeamPower }) => {
        setTeams(payload.teams);
        setAverage(payload.average);
      });
  }, []);

  const rows = useMemo(() => {
    const sign = dir === "desc" ? -1 : 1;
    return [...teams].sort((a, b) => ((a[sortKey] - b[sortKey]) * sign) || a.name.localeCompare(b.name));
  }, [teams, sortKey, dir]);

  function header(key: SortKey, label: string) {
    return (
      <th className={sortKey === key ? "sorted" : ""}>
        <button type="button" onClick={() => {
          if (sortKey === key) setDir((value) => (value === "desc" ? "asc" : "desc"));
          else {
            setSortKey(key);
            setDir(key === "def" || key === "tov" ? "asc" : "desc");
          }
        }}>{label}</button>
      </th>
    );
  }

  const deep = mode === "deep";

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Teams</h1>
          <p>Power Rankings are ordered purely by Net Rating, highest first. There is no composite formula. Click a column to sort by that figure; Rank stays the Net Rating rank. League rank sits beside each figure. No club logos.</p>
        </div>
        <span className="statusline sample">Sample Team Power Ratings</span>
      </div>
      <p className="actions">
        <Link className="btn" href="/teams/compare">Team vs Team</Link>
      </p>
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
                {deep && header("efg", "eFG%")}
                {deep && header("tov", "TOV%")}
                {deep && header("oreb", "OREB%")}
                {deep && header("ftr", "FTR")}
                {deep && header("rim", "Rim FG%")}
                {deep && header("glass", "Def. Glass")}
              </tr>
            </thead>
            <tbody>
              {average && <PowerRow team={average} rank="—" deep={deep} pinned />}
              {rows.map((team) => <PowerRow key={team.abbr} team={team} rank={String(team.ranks.net)} deep={deep} />)}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function PowerRow({ team, rank, deep, pinned }: { team: TeamPower; rank: string; deep: boolean; pinned?: boolean }) {
  const cell = (key: "net" | "off" | "def" | "pace" | "efg" | "tov" | "oreb" | "ftr" | "rim" | "glass", digits = 1) => (
    <td className="stat">
      {team[key].toFixed(digits)}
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
      {deep && cell("efg")}
      {deep && cell("tov")}
      {deep && cell("oreb")}
      {deep && cell("ftr")}
      {deep && cell("rim")}
      {deep && cell("glass")}
    </tr>
  );
}
