"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import type { TeamPower } from "@/lib/nba-power";
import type { AnalyticsPayload, NbaGame, PlayerRow } from "@/lib/types";
import MetricTooltip from "@/components/MetricTooltip";
import { TEAM_METRIC_IDS } from "@/lib/metricGlossary";
import LastUpdated from "@/components/LastUpdated";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import Monogram from "@/components/Monogram";
import { etDateStamp, formatTipoff, gameScoreLabel } from "@/lib/format";

function scoreTip(row: { status: string; time: string; date: string }): string {
  const underway = /final|live|progress|half|qtr|quarter/i.test(row.status);
  const tip = formatTipoff(row.time || (underway ? "" : row.status), row.date);
  if (underway && tip) return `${row.status} · ${tip}`;
  if (underway) return row.status;
  return tip || row.status;
}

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
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [date, setDate] = useState(() => etDateStamp());
  const [games, setGames] = useState<NbaGame[]>([]);
  const [note, setNote] = useState("");
  const [live, setLive] = useState(false);
  const [selected, setSelected] = useState(search.get("game") ?? "");
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [gamesLoaded, setGamesLoaded] = useState(false);

  useEffect(() => {
    setGamesLoaded(false);
    fetch(`/api/games?date=${date}`)
      .then((r) => r.json())
      .then((payload: { games?: NbaGame[]; live?: boolean; note?: string; updatedAt?: string; error?: string }) => {
        const list = payload.games ?? [];
        setGames(list);
        setLive(Boolean(payload.live));
        setNote(payload.note ?? payload.error ?? "");
        setUpdatedAt(payload.updatedAt);
        setSelected((current) => (current && list.some((game) => game.id === current) ? current : list[0]?.id || ""));
      })
      .catch(() => {
        setGames([]);
        setNote("The scoreboard could not be loaded. Refresh the page to try again.");
      })
      .finally(() => setGamesLoaded(true));
  }, [date]);

  useEffect(() => {
    fetch(`/api/power?${seasonQuery}`).then((r) => r.json()).then((payload: { teams?: TeamPower[] }) => setTeams(payload.teams ?? [])).catch(() => setTeams([]));
    fetch(`/api/analytics?sport=nba&${seasonQuery}`).then((r) => r.json()).then((payload: AnalyticsPayload) => setPlayers(payload.players ?? [])).catch(() => setPlayers([]));
  }, [seasonQuery]);

  const game = games.find((row) => row.id === selected) ?? games[0];
  const away = teams.find((team) => team.abbr === game?.awayAbbr);
  const home = teams.find((team) => team.abbr === game?.homeAbbr);
  const rotation = (abbr?: string) => players
    .filter((player) => player.team === abbr)
    .sort((a, b) => (b.values.min ?? 0) - (a.values.min ?? 0))
    .slice(0, 5);
  const awayKeys = useMemo(() => rotation(game?.awayAbbr), [players, game]);
  const homeKeys = useMemo(() => rotation(game?.homeAbbr), [players, game]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Games & Matchups</h1>
          <p>Read the slate, then open a matchup preview with power ratings and player rates.</p>
        </div>
        <div>
          <span className={`statusline ${live ? "live" : "sample"}`}>{live ? "Live BALLDONTLIE API" : "Scoreboard"}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <div className="toolbar">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <button type="button" className="btn" onClick={() => setDate((d) => shift(d, -1))}>Previous night</button>
        <input
          type="date"
          value={date}
          min={shift(etDateStamp(), -400)}
          max={shift(etDateStamp(), 14)}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Score date"
        />
        <button type="button" className="btn" onClick={() => setDate((d) => shift(d, 1))}>Next night</button>
      </div>
      <p className="muted">{note}</p>
      <div className="games">
        {!gamesLoaded && <p className="muted" role="status">Loading the scoreboard…</p>}
        {gamesLoaded && games.length === 0 && <p className="muted">No games on this date.</p>}
        {games.map((row) => (
          <button type="button" className={`card game ${game?.id === row.id ? "on" : ""}`} key={row.id} onClick={() => setSelected(row.id)}>
            <div className="muted tip-time">{scoreTip(row)}</div>
            <div className="row"><span><Monogram name={row.awayAbbr} team={row.awayAbbr} /> {row.awayName || row.awayAbbr}</span><strong className="score">{gameScoreLabel(row.status, row.awayScore)}</strong></div>
            <div className="row"><span><Monogram name={row.homeAbbr} team={row.homeAbbr} /> {row.homeName || row.homeAbbr}</span><strong className="score">{gameScoreLabel(row.status, row.homeScore)}</strong></div>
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
                  ["NET", "net"],
                  ["ORTG", "off"],
                  ["DRTG", "def"],
                  ["PACE", "pace"],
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
          <Monogram name={player.name} team={player.team} />
          <Link href={`/player/nba/${player.id}`}>{player.name}</Link>
          {" · "}<MetricTooltip id="ts" label="TS%" /> {((player.values.ts ?? 0) * 100).toFixed(1)}% · <MetricTooltip id="pts36" label="PTS/36" /> {(player.values.pts36 ?? 0).toFixed(1)} · <MetricTooltip id="min" label="MIN" /> {(player.values.min ?? 0).toFixed(1)}
        </p>
      ))}
    </div>
  );
}
