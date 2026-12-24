"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import HomeSearch from "@/components/HomeSearch";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { namedPlayers } from "@/lib/nba-roster";
import { nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload, NbaGame } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";
import Monogram from "@/components/Monogram";
import { nbaRankFloor } from "@/lib/metrics";
import { etDateStamp, formatTipoff, gameScoreLabel } from "@/lib/format";

export default function TodayHub() {
  const search = useSearchParams();
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [games, setGames] = useState<NbaGame[]>([]);
  const [gameNote, setGameNote] = useState("Reading the recent slate…");
  const [gamesLoaded, setGamesLoaded] = useState(false);
  const [players, setPlayers] = useState<AnalyticsPayload | null>(null);
  const [power, setPower] = useState<TeamPower[]>([]);
  const [live, setLive] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [modeLabel, setModeLabel] = useState("Live scoreboard");
  const [openGame, setOpenGame] = useState("");

  useEffect(() => {
    document.title = "Today · Pace & Pitch";
    const date = etDateStamp();
    fetch(`/api/games?date=${date}`)
      .then((r) => r.json())
      .then((payload: { games: NbaGame[]; note: string; live?: boolean; updatedAt?: string }) => {
        setGames(payload.games ?? []);
        setGameNote(payload.note);
        setGamesLoaded(true);
        if (payload.live) setLive(true);
        if (payload.updatedAt) setUpdatedAt(payload.updatedAt);
      })
      .catch(() => {
        setGameNote("The slate could not be loaded.");
        setGamesLoaded(true);
      });
    fetch(`/api/analytics?sport=nba&${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        if (payload.players?.length) sessionStorage.setItem(`pp-leaders:${seasonQuery}`, JSON.stringify(payload));
        setPlayers({ ...payload, players: namedPlayers(payload.players ?? []) });
        setLive(payload.mode === "live");
        setModeLabel(payload.mode === "live" ? payload.modeLabel : payload.players.length ? `Sample ${nbaSeasonLabel(season)}` : "Season not available");
        if (payload.updatedAt) setUpdatedAt(payload.updatedAt);
      })
      .catch(() => {
        const saved = sessionStorage.getItem(`pp-leaders:${seasonQuery}`);
        if (saved) setPlayers(JSON.parse(saved) as AnalyticsPayload);
        else setPlayers(null);
      });
    fetch(`/api/power?${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[] }) => {
        if (payload.teams?.length) sessionStorage.setItem(`pp-power:${seasonQuery}`, JSON.stringify(payload.teams));
        setPower([...payload.teams].sort((a, b) => b.net - a.net || a.name.localeCompare(b.name)));
      })
      .catch(() => {
        const saved = sessionStorage.getItem(`pp-power:${seasonQuery}`);
        if (saved) setPower(JSON.parse(saved) as TeamPower[]);
      });
  }, [season, seasonQuery]);

  const rankFloor = nbaRankFloor(players?.players ?? []);
  const qualified = (players?.players ?? []).filter((player) => (player.values.min ?? 0) > 15 && (player.values.gp ?? 0) >= rankFloor.gp);
  const standouts = [...qualified].sort((a, b) => (b.values.ts ?? 0) - (a.values.ts ?? 0)).slice(0, 5);
  const scorers = [...qualified].sort((a, b) => (b.values.pts36 ?? 0) - (a.values.pts36 ?? 0)).slice(0, 5);
  const teams = power.slice(0, 10);
  const netByAbbr = new Map(power.map((team) => [team.abbr, team.net]));

  return (
    <main className="today">
      <div className="hero today-hero">
        <div>
          <p className="kicker">NBA analytics desk</p>
          <h1>Today</h1>
          <p>Tonight’s {nbaSeasonLabel(season)} games, the league’s most efficient scorers, and the best teams by Net Rating. New to a stat? Tap its name for a plain explanation.</p>
        </div>
        <div>
          <span className={`statusline ${live ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>

      <div className="today-tools">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <HomeSearch seasonQuery={seasonQuery} initialQuery={search.get("q") ?? ""} />
      </div>

      <nav className="start-here" aria-label="Start here">
        <Link href="/compare"><strong>Compare two players</strong><span>Side by side, stat by stat</span></Link>
        <Link href="/chart-lab"><strong>Chart Lab</strong><span>Plot any two stats against each other</span></Link>
        <Link href="/teams"><strong>Team rankings</strong><span>All 30 teams by Net Rating</span></Link>
        <Link href="/glossary"><strong>What the stats mean</strong><span>Every metric in plain words</span></Link>
      </nav>

      <section className="card slate-card">
        <div className="section-label"><span>Tonight’s slate</span><span>{live ? "Live scoreboard" : "Scoreboard"}</span></div>
        <p className="muted slate-note">{gameNote}</p>
        <div className="slate-scroll">
          {gamesLoaded && games.length === 0 && <p className="muted">No games on today’s slate. Open Games to move the date.</p>}
          {games.map((game) => {
            const awayNet = netByAbbr.get(game.awayAbbr);
            const homeNet = netByAbbr.get(game.homeAbbr);
            const edge = awayNet != null && homeNet != null
              ? awayNet === homeNet
                ? "Level on NET"
                : `${(awayNet > homeNet ? game.awayAbbr : game.homeAbbr)} +${Math.abs(awayNet - homeNet).toFixed(1)} EDGE`
              : "NET edge pending";
            const away = power.find((team) => team.abbr === game.awayAbbr);
            const home = power.find((team) => team.abbr === game.homeAbbr);
            return (
              <div className="card game slate-game" key={game.id}>
                <button type="button" className="slate-toggle" onClick={() => setOpenGame((current) => current === game.id ? "" : game.id)}>
                  <div className="muted tip-time">{formatTipoff(game.time || game.status, game.date) || game.status}</div>
                  <div className="row"><span><Monogram name={game.awayAbbr} team={game.awayAbbr} /> {game.awayName || game.awayAbbr}</span><strong className="score">{gameScoreLabel(game.status, game.awayScore)}</strong></div>
                  <div className="row"><span><Monogram name={game.homeAbbr} team={game.homeAbbr} /> {game.homeName || game.homeAbbr}</span><strong className="score">{gameScoreLabel(game.status, game.homeScore)}</strong></div>
                  <div className="slate-edge">{edge}</div>
                </button>
                {openGame === game.id && away && home && (
                  <div className="slate-preview">
                    <p>NET edge {away.net === home.net ? "is level" : `${(away.net > home.net ? away.abbr : home.abbr)} +${Math.abs(away.net - home.net).toFixed(1)}`}.</p>
                    <p>eFG% {away.efg.toFixed(1)} / {home.efg.toFixed(1)} · TOV% {away.tov.toFixed(1)} / {home.tov.toFixed(1)} · OREB% {away.oreb.toFixed(1)} / {home.oreb.toFixed(1)} · FTR {away.ftr.toFixed(1)} / {home.ftr.toFixed(1)} · dTOV {away.dtov.toFixed(1)} / {home.dtov.toFixed(1)}</p>
                    <Link href={`/scores?game=${encodeURIComponent(game.id)}&${seasonQuery}`}>Open matchup</Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {players && players.players.length === 0 && (
        <section className="card" role="status">
          <h2>Season not available</h2>
          <p>No {nbaSeasonLabel(season)} leaders or player rates are available on this desk.</p>
          <p><Link className="btn primary" href="/?season=2026-27">Back to 2026-27</Link></p>
        </section>
      )}

      {!(players && players.players.length === 0) && <div className="hub-split">
        <section className="card">
          <h2>Leaders</h2>
          <p className="muted">Players averaging over 15 minutes a game, in at least {rankFloor.gp} games.</p>
          <h3><MetricTooltip id="ts" label="TS%" /></h3>
          <p className="muted hub-explain">Scoring efficiency, with threes and free throws counted.</p>
          <ol className="hub-list">
            {standouts.map((player) => (
              <li key={player.id}>
                <Link href={`/player/nba/${player.id}?season=${nbaSeasonLabel(season)}`}>
                  <Monogram name={player.name} team={player.team} />
                  {player.name}
                </Link>
                <span>{((player.values.ts ?? 0) * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ol>
          <h3><MetricTooltip id="pts36" label="PTS/36" /></h3>
          <p className="muted hub-explain">Points per 36 minutes, so starters and bench players compare fairly.</p>
          <ol className="hub-list">
            {scorers.map((player) => (
              <li key={`pts-${player.id}`}>
                <Link href={`/player/nba/${player.id}?season=${nbaSeasonLabel(season)}`}>
                  <Monogram name={player.name} team={player.team} />
                  {player.name}
                </Link>
                <span>{(player.values.pts36 ?? 0).toFixed(1)}</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="panel">
          <div className="section-label"><span>Top 10 Power Ratings</span><span>Ordered purely by Net Rating</span></div>
          <div className="tablewrap">
            <table>
              <caption>Top 10 ordered purely by Net Rating, highest first. No composite formula. Open Teams for the full board.</caption>
              <thead>
                <tr>
                  <th>Rank</th>
                  <th className="left">Team</th>
                  <th><MetricTooltip id="teamRecord" label="Record" /></th>
                  <th><MetricTooltip id="teamNet" label="NET" /></th>
                  <th><MetricTooltip id="teamOff" label="ORTG" /></th>
                  <th><MetricTooltip id="teamDef" label="DRTG" /></th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <tr key={team.abbr}>
                    <td>{team.ranks.net}</td>
                    <td className="left"><Link href={`/teams/${team.abbr}?${seasonQuery}`}>{team.abbr} · {team.name}</Link></td>
                    <td>{team.record}</td>
                    <td className="stat">{team.net > 0 ? "+" : ""}{team.net.toFixed(1)}</td>
                    <td className="stat">{team.off.toFixed(1)}</td>
                    <td className="stat">{team.def.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>}
    </main>
  );
}
