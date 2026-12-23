"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import type { TeamPower } from "@/lib/nba-power";
import type { AnalyticsPayload, NbaGame, PlayerRow } from "@/lib/types";
import MetricTooltip from "@/components/MetricTooltip";
import { TEAM_METRIC_IDS } from "@/lib/metricGlossary";
import LastUpdated from "@/components/LastUpdated";

function shift(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function ScoresPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening Games & Matchups…</p></main>}>
      <Matchups />
    </Suspense>
  );
}

function Matchups() {
  const search = useSearchParams();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [games, setGames] = useState<NbaGame[]>([]);
  const [note, setNote] = useState("");
  const [live, setLive] = useState(false);
  const [selected, setSelected] = useState(search.get("game") ?? "");
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();

  useEffect(() => {
    fetch(`/api/games?date=${date}`)
      .then((r) => r.json())
      .then((payload: { games: NbaGame[]; live: boolean; note: string; updatedAt?: string }) => {
        setGames(payload.games);
        setLive(payload.live);
        setNote(payload.note);
        setUpdatedAt(payload.updatedAt);
        setSelected((current) => current || payload.games[0]?.id || "");
      });
  }, [date]);

  useEffect(() => {
    fetch("/api/power").then((r) => r.json()).then((payload: { teams: TeamPower[] }) => setTeams(payload.teams));
    fetch("/api/analytics?sport=nba").then((r) => r.json()).then((payload: AnalyticsPayload) => setPlayers(payload.players));
  }, []);

  const game = games.find((row) => row.id === selected) ?? games[0];
  const away = teams.find((team) => team.abbr === game?.awayAbbr);
  const home = teams.find((team) => team.abbr === game?.homeAbbr);
  const awayKeys = useMemo(() => players.filter((player) => player.team === game?.awayAbbr).slice(0, 2), [players, game]);
  const homeKeys = useMemo(() => players.filter((player) => player.team === game?.homeAbbr).slice(0, 2), [players, game]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Games & Matchups</h1>
          <p>Read the slate, then open a matchup preview with power ratings and player rates.</p>
        </div>
        <div>
          <span className={`statusline ${live ? "live" : "sample"}`}>{live ? "Live BALLDONTLIE API" : "Sample scoreboard · BALLDONTLIE-ready"}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setDate((d) => shift(d, -1))}>Previous night</button>
        <input
          type="date"
          value={date}
          min={shift(new Date().toISOString().slice(0, 10), -400)}
          max={shift(new Date().toISOString().slice(0, 10), 14)}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Score date"
        />
        <button type="button" className="btn" onClick={() => setDate((d) => shift(d, 1))}>Next night</button>
      </div>
      <p className="muted">{note}</p>
      <div className="games">
        {games.length === 0 && <p className="muted">No games on this date.</p>}
        {games.map((row) => (
          <button type="button" className={`card game ${game?.id === row.id ? "on" : ""}`} key={row.id} onClick={() => setSelected(row.id)}>
            <div className="muted">{row.status}{row.time ? ` · ${row.time}` : ""}</div>
            <div className="row"><span>{row.awayAbbr} · {row.awayName}</span><strong className="score">{row.awayScore}</strong></div>
            <div className="row"><span>{row.homeAbbr} · {row.homeName}</span><strong className="score">{row.homeScore}</strong></div>
          </button>
        ))}
      </div>
      {game && away && home && (
        <section className="card matchup">
          <p className="kicker">Matchup preview</p>
          <h2>{away.abbr} at {home.abbr}</h2>
          <p>{live ? "Net-rating edge" : "Sample edge"}: {away.net === home.net ? "the clubs are level on net rating." : `${(away.net > home.net ? away : home).name} holds the better net rating by ${Math.abs(away.net - home.net).toFixed(1)}.` } This is a rating comparison, not a prediction of the final score.</p>
          <div className="tablewrap">
            <table>
              <thead><tr><th className="left">Figure</th><th>{away.abbr}</th><th>{home.abbr}</th></tr></thead>
              <tbody>
                {([
                  ["Net Rating", "net"],
                  ["Offense Rating", "off"],
                  ["Defense Rating", "def"],
                  ["Pace", "pace"],
                  ["eFG%", "efg"],
                  ["TOV%", "tov"],
                  ["OREB%", "oreb"],
                  ["FTR", "ftr"],
                ] as const).map(([label, key]) => (
                  <tr key={key}>
                    <td className="left"><MetricTooltip id={TEAM_METRIC_IDS[key] ?? key} label={label} /></td>
                    <td className="stat">{Number.isFinite(away[key]) ? away[key].toFixed(1) : "—"} <small className="rank-inline">{away.ranks[key] || "—"}</small></td>
                    <td className="stat">{Number.isFinite(home[key]) ? home[key].toFixed(1) : "—"} <small className="rank-inline">{home.ranks[key] || "—"}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="hub-split">
            <PlayerRates title={away.abbr} players={awayKeys} />
            <PlayerRates title={home.abbr} players={homeKeys} />
          </div>
          <p className="actions">
            <Link className="btn" href={`/teams/compare?a=${away.abbr}&b=${home.abbr}`}>Team vs Team</Link>
          </p>
        </section>
      )}
    </main>
  );
}

function PlayerRates({ title, players }: { title: string; players: PlayerRow[] }) {
  return (
    <div>
      <h3>{title} rate matchup</h3>
      {players.map((player) => (
        <p key={player.id}>
          <Link href={`/player/nba/${player.id}`}>{player.name}</Link>
          {" · "}<MetricTooltip id="ts" label="Shooting efficiency" /> {((player.values.ts ?? 0) * 100).toFixed(1)}% · <MetricTooltip id="pts36" label="Scoring per 36" /> {(player.values.pts36 ?? 0).toFixed(1)}
        </p>
      ))}
    </div>
  );
}
