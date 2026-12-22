"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { initials } from "@/lib/format";
import type { TeamPower } from "@/lib/nba-power";
import type { AnalyticsPayload, PlayerRow } from "@/lib/types";

export default function TeamPage() {
  const params = useParams<{ abbr: string }>();
  const abbr = String(params.abbr ?? "").toUpperCase();
  const [team, setTeam] = useState<TeamPower | null>(null);
  const [roster, setRoster] = useState<PlayerRow[]>([]);

  useEffect(() => {
    fetch("/api/power")
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[] }) => setTeam(payload.teams.find((row) => row.abbr === abbr) ?? null));
    fetch("/api/analytics?sport=nba")
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => setRoster(payload.players.filter((player) => player.team === abbr)));
  }, [abbr]);

  if (!team) return <main><p className="muted">Opening the team page…</p></main>;

  const factors = [
    ["Offense Rating", team.off, team.ranks.off],
    ["Defense Rating", team.def, team.ranks.def],
    ["Net Rating", team.net, team.ranks.net],
    ["Pace", team.pace, team.ranks.pace],
    ["Shot Making", team.efg, team.ranks.efg],
    ["Turnover Rate", team.tov, team.ranks.tov],
    ["Offensive Glass", team.oreb, team.ranks.oreb],
    ["Free-Throw Rate", team.ftr, team.ranks.ftr],
  ] as const;

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">{team.conference} · {team.abbr}</p>
          <h1>{team.name}</h1>
          <p>Sample record {team.record}. Ratings are illustrative and labeled sample.</p>
        </div>
        <span className="statusline sample">Sample Team Power Ratings</span>
      </div>
      <div className="actions">
        <Link className="btn" href={`/nba/lineups?team=${team.abbr}`}>NBA Lineup Data</Link>
        <Link className="btn" href={`/teams/compare?a=${team.abbr}`}>Team vs Team</Link>
      </div>
      <section className="card">
        <h2>Offense and defense profile</h2>
        <div className="factor-grid">
          {factors.map(([label, value, rank]) => (
            <div key={label}>
              <span className="muted">{label}</span>
              <strong>{value.toFixed(1)} <small className="rank-inline">{rank}</small></strong>
            </div>
          ))}
        </div>
      </section>
      <section className="panel">
        <div className="section-label"><span>Roster rates</span><span>Shooting efficiency and per-36 rates</span></div>
        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th className="left">Player</th>
                <th>Shooting Efficiency</th>
                <th>Scoring per 36</th>
                <th>Playmaking per 36</th>
                <th>Rebounding per 36</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((player) => (
                <tr key={player.id}>
                  <td className="left">
                    <Link className="who" href={`/player/nba/${player.id}`}>
                      <span className="mono">{initials(player.name)}</span>
                      {player.name}
                    </Link>
                  </td>
                  <td className="stat">{((player.values.ts ?? 0) * 100).toFixed(1)}%</td>
                  <td className="stat">{(player.values.pts36 ?? 0).toFixed(1)}</td>
                  <td className="stat">{(player.values.ast36 ?? 0).toFixed(1)}</td>
                  <td className="stat">{(player.values.reb36 ?? 0).toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
