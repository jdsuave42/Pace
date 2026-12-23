"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { initials } from "@/lib/format";
import type { TeamPower } from "@/lib/nba-power";
import { onSeasonRoster } from "@/lib/nba-roster";
import type { AnalyticsPayload, PlayerRow } from "@/lib/types";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";

export default function TeamPage() {
  const params = useParams<{ abbr: string }>();
  const abbr = String(params.abbr ?? "").toUpperCase();
  const [team, setTeam] = useState<TeamPower | null>(null);
  const [roster, setRoster] = useState<PlayerRow[]>([]);
  const [mode, setMode] = useState<"sample" | "live">("sample");
  const [modeLabel, setModeLabel] = useState("Sample Team Power Ratings");
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();

  useEffect(() => {
    fetch("/api/power")
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[]; mode?: "sample" | "live"; modeLabel?: string; updatedAt?: string }) => {
        setTeam(payload.teams.find((row) => row.abbr === abbr) ?? null);
        setMode(payload.mode === "live" ? "live" : "sample");
        setModeLabel(payload.modeLabel ?? "Sample Team Power Ratings");
        setUpdatedAt(payload.updatedAt);
      });
    fetch("/api/analytics?sport=nba")
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => setRoster(payload.players.filter((player) => onSeasonRoster(player, abbr))));
  }, [abbr]);

  if (!team) return <main><p className="muted">Opening the team page…</p></main>;

  const factors = [
    ["teamOff", "Offense Rating", team.off, team.ranks.off],
    ["teamDef", "Defense Rating", team.def, team.ranks.def],
    ["teamNet", "Net Rating", team.net, team.ranks.net],
    ["teamPace", "Pace", team.pace, team.ranks.pace],
    ["teamEfg", "Shot Making", team.efg, team.ranks.efg],
    ["teamTov", "Turnover Rate", team.tov, team.ranks.tov],
    ["teamOreb", "Offensive Glass", team.oreb, team.ranks.oreb],
    ["teamFtr", "Free-Throw Rate", team.ftr, team.ranks.ftr],
  ] as const;

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">{team.conference} · {team.abbr}</p>
          <h1>{team.name}</h1>
          <p>{mode === "live" ? `Record ${team.record}. Ratings come from BALLDONTLIE GOAT team figures.` : `Sample record ${team.record}. Ratings are illustrative and labeled sample.`}</p>
        </div>
        <div>
          <span className={`statusline ${mode === "live" ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <div className="actions">
        <Link className="btn" href={`/nba/lineups?team=${team.abbr}`}>NBA Lineup Data</Link>
        <Link className="btn" href={`/teams/compare?a=${team.abbr}`}>Team vs Team</Link>
      </div>
      <section className="card">
        <h2>Offense and defense profile</h2>
        <div className="factor-grid">
          {factors.map(([id, label, value, rank]) => (
            <div key={id}>
              <span className="muted"><MetricTooltip id={id} label={label} /></span>
              <strong>{Number.isFinite(value) ? value.toFixed(1) : "—"} <small className="rank-inline">{rank || "—"}</small></strong>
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
                <th><MetricTooltip id="ts" label="Shooting Efficiency" /></th>
                <th><MetricTooltip id="pts36" label="Scoring per 36" /></th>
                <th><MetricTooltip id="ast36" label="Playmaking per 36" /></th>
                <th><MetricTooltip id="reb36" label="Rebounding per 36" /></th>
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
                  <td className="stat">{player.values.ts == null ? "—" : `${(player.values.ts * 100).toFixed(1)}%`}</td>
                  <td className="stat">{player.values.pts36 == null ? "—" : player.values.pts36.toFixed(1)}</td>
                  <td className="stat">{player.values.ast36 == null ? "—" : player.values.ast36.toFixed(1)}</td>
                  <td className="stat">{player.values.reb36 == null ? "—" : player.values.reb36.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
