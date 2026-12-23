"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { initials } from "@/lib/format";
import type { TeamPower } from "@/lib/nba-power";
import { formatLineupDelta, lineupDeltaTone } from "@/lib/lineup-delta";
import { onSeasonRoster } from "@/lib/nba-roster";
import { nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload, PlayerRow } from "@/lib/types";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";

export default function TeamDesk() {
  const params = useParams<{ abbr: string }>();
  const abbr = String(params.abbr ?? "").toUpperCase();
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [team, setTeam] = useState<TeamPower | null>(null);
  const [roster, setRoster] = useState<PlayerRow[]>([]);
  const [mode, setMode] = useState<"sample" | "live">("sample");
  const [modeLabel, setModeLabel] = useState("Sample Team Power Ratings");
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(false);
    setTeam(null);
    setRoster([]);
    fetch(`/api/power?${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[]; mode?: "sample" | "live"; modeLabel?: string; updatedAt?: string }) => {
        setTeam(payload.teams.find((row) => row.abbr === abbr) ?? null);
        setMode(payload.mode === "live" ? "live" : "sample");
        setModeLabel(payload.modeLabel ?? "Sample Team Power Ratings");
        setUpdatedAt(payload.updatedAt);
        setReady(true);
      })
      .catch(() => setReady(true));
    fetch(`/api/analytics?sport=nba&${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => setRoster(payload.players.filter((player) => onSeasonRoster(player, abbr))));
  }, [abbr, seasonQuery]);

  if (!ready) return <main><p className="muted">Opening the team page…</p></main>;
  if (!team) {
    return (
      <main>
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <p className="muted">No {nbaSeasonLabel(season)} ratings for {abbr}.</p>
      </main>
    );
  }

  const factors = [
    ["teamOff", "Offense Rating", team.off, team.ranks.off],
    ["teamDef", "Defense Rating", team.def, team.ranks.def],
    ["teamDtov", "dTOV influence", team.dtov, team.ranks.dtov],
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
          <p className="kicker">{team.conference} · {team.abbr} · {nbaSeasonLabel(season)}</p>
          <h1>{team.name}</h1>
          <p>{mode === "live" ? `Record ${team.record}. Ratings come from BALLDONTLIE GOAT team figures.` : `Sample record ${team.record}. Ratings are illustrative and labeled sample.`}</p>
        </div>
        <div>
          <span className={`statusline ${mode === "live" ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <div className="actions">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <Link className="btn" href={`/nba/lineups?team=${team.abbr}&from=${nbaSeasonLabel(season)}&to=${nbaSeasonLabel(season)}`}>NBA Lineup Data</Link>
        <Link className="btn" href={`/teams/compare?a=${team.abbr}&${seasonQuery}`}>Team vs Team</Link>
        <Link className="btn" href={`/teams?${seasonQuery}`}>All teams</Link>
      </div>
      <section className="card">
        <h2>Offense vs defense Four Factors</h2>
        <div className="hub-split">
          <div>
            <h3>Offense</h3>
            <div className="factor-grid">
              {[
                ["eFG%", team.efg, team.ranks.efg],
                ["TOV%", team.tov, team.ranks.tov],
                ["OREB%", team.oreb, team.ranks.oreb],
                ["FTR", team.ftr, team.ranks.ftr],
              ].map(([label, value, rank]) => (
                <div key={String(label)}>
                  <span className="muted">{label}</span>
                  <strong>{typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "—"} <small className="rank-inline">#{rank || "—"}</small></strong>
                </div>
              ))}
            </div>
          </div>
          <div>
            <h3>Defense</h3>
            <div className="factor-grid">
              {[
                ["DEF eFG%", team.defEfg, team.ranks.defEfg],
                ["DEF TOV%", team.defTov, team.ranks.defTov],
                ["DREB%", team.glass, team.ranks.glass],
                ["DEF FTR", team.defFtr, team.ranks.defFtr],
                ["dTOV", team.dtov, team.ranks.dtov],
              ].map(([label, value, rank]) => (
                <div key={String(label)}>
                  <span className="muted">{label}</span>
                  <strong>{typeof value === "number" && Number.isFinite(value) ? value.toFixed(1) : "—"} <small className="rank-inline">#{rank || "—"}</small></strong>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
      <section className="card">
        <h2>Offense and defense profile</h2>
        <div className="factor-grid">
          {factors.map(([id, label, value, rank]) => (
            <div key={id}>
              <span className="muted"><MetricTooltip id={id} label={label} /></span>
              <strong>
                {id === "teamDtov"
                  ? <span className={`signed ${Number.isFinite(value) ? lineupDeltaTone("dtov", value) : "flat"}`}>{Number.isFinite(value) ? formatLineupDelta(value) : "—"}</span>
                  : (Number.isFinite(value) ? value.toFixed(1) : "—")}
                {" "}
                <small className="rank-inline">{rank || "—"}</small>
              </strong>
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
                    <Link className="who" href={`/player/nba/${player.id}?season=${nbaSeasonLabel(season)}`}>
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
