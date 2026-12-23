"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import HomeSearch from "@/components/HomeSearch";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { mlbIsLocked } from "@/lib/launch";
import { namedPlayers } from "@/lib/nba-roster";
import { nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload, NbaGame } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";

const HUB = [
  { href: "/nba", label: "NBA Dashboard", blurb: "Sort the league by rate and efficiency." },
  { href: "/players", label: "Players", blurb: "Open a scouting card or scan the rate board." },
  { href: "/teams", label: "Teams", blurb: "Power ratings, team pages, and team compare." },
  { href: "/nba/lineups", label: "NBA Lineup Data", blurb: "On/off groups, On/Offs, and shared lineup minutes." },
  { href: "/scores", label: "Games & Matchups", blurb: "The slate, plus a side-by-side preview." },
  { href: "/nba/query", label: "NBA Query Lab", blurb: "Stack rate rules and share the result." },
  { href: "/learn", label: "Learn", blurb: "Plain-English notes on the NBA numbers." },
];

export default function TodayHub() {
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [games, setGames] = useState<NbaGame[]>([]);
  const [gameNote, setGameNote] = useState("Reading the recent slate…");
  const [players, setPlayers] = useState<AnalyticsPayload | null>(null);
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [live, setLive] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [modeLabel, setModeLabel] = useState("Sample Data · BALLDONTLIE-ready");

  useEffect(() => {
    document.title = "Today · Pace & Pitch";
    const date = new Date().toISOString().slice(0, 10);
    fetch(`/api/games?date=${date}`)
      .then((r) => r.json())
      .then((payload: { games: NbaGame[]; note: string; live?: boolean; updatedAt?: string }) => {
        setGames(payload.games.slice(0, 6));
        setGameNote(payload.note);
        if (payload.live) setLive(true);
        if (payload.updatedAt) setUpdatedAt(payload.updatedAt);
      })
      .catch(() => setGameNote("The slate could not be loaded."));
    fetch(`/api/analytics?sport=nba&${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        setPlayers({ ...payload, players: namedPlayers(payload.players ?? []) });
        setLive(payload.mode === "live");
        setModeLabel(payload.mode === "live" ? payload.modeLabel : `Sample ${nbaSeasonLabel(season)}`);
        if (payload.updatedAt) setUpdatedAt(payload.updatedAt);
      })
      .catch(() => setPlayers(null));
    fetch(`/api/power?${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: { teams: TeamPower[] }) => setTeams([...payload.teams].sort((a, b) => b.net - a.net || a.name.localeCompare(b.name)).slice(0, 10)))
      .catch(() => setTeams([]));
  }, [season, seasonQuery]);

  const qualified = (players?.players ?? []).filter((player) => (player.values.min ?? 0) > 15);
  const standouts = [...qualified].sort((a, b) => (b.values.ts ?? 0) - (a.values.ts ?? 0)).slice(0, 5);
  const scorers = [...qualified].sort((a, b) => (b.values.pts36 ?? 0) - (a.values.pts36 ?? 0)).slice(0, 5);

  return (
    <main className="today">
      <HomeSearch seasonQuery={seasonQuery} />
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Today</h1>
          <p>A first read of the {nbaSeasonLabel(season)} NBA night: the slate, the standout rates, and the clubs at the top of the power board.</p>
        </div>
        <div>
          <span className={`statusline ${live ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>

      {mlbIsLocked() && (
        <aside className="card mlb-lock mlb-lock-home">
          <p className="kicker">Ballpark desk</p>
          <h2>MLB · Coming Soon</h2>
          <p>The baseball desk stays locked for launch. This hub is the NBA side.</p>
          <Link className="btn" href="/mlb">Why MLB is locked</Link>
        </aside>
      )}

      <div className="toolbar">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
      </div>

      <section className="hub-grid" aria-label="NBA hub">
        {HUB.map((card) => (
          <Link className="card hub-card" key={card.href} href={card.href.includes("?") ? `${card.href}&${seasonQuery}` : `${card.href}?${seasonQuery}`}>
            <strong>{card.label}</strong>
            <span>{card.blurb}</span>
          </Link>
        ))}
      </section>

      <section className="card">
        <div className="section-label"><span>Today and recent slate</span><span>{live ? "Live scoreboard" : "Sample scoreboard"}</span></div>
        <p className="muted">{gameNote}</p>
        <div className="games">
          {games.length === 0 && <p className="muted">No games on today’s slate. Open Games & Matchups to move the date.</p>}
          {games.map((game) => (
            <Link className="card game" key={game.id} href={`/scores?game=${encodeURIComponent(game.id)}`}>
              <div className="muted">{game.status}</div>
              <div className="row"><span>{game.awayAbbr} · {game.awayName}</span><strong className="score">{game.awayScore}</strong></div>
              <div className="row"><span>{game.homeAbbr} · {game.homeName}</span><strong className="score">{game.homeScore}</strong></div>
            </Link>
          ))}
        </div>
      </section>

      <div className="hub-split">
        <section className="card">
          <h2><MetricTooltip id="ts" label="Standout shooting efficiency" /></h2>
          <p className="muted">Highest shooting efficiency among players over 15 minutes per game. Rates only.</p>
          <ol className="hub-list">
            {standouts.map((player) => (
              <li key={player.id}>
                <Link href={`/player/nba/${player.id}?season=${nbaSeasonLabel(season)}`}>{player.name}</Link>
                <span>{((player.values.ts ?? 0) * 100).toFixed(1)}%</span>
              </li>
            ))}
          </ol>
        </section>
        <section className="card">
          <h2><MetricTooltip id="pts36" label="League scoring rate leaders" /></h2>
          <p className="muted">Scoring per 36 minutes among players over 15 minutes per game, not season point totals.</p>
          <ol className="hub-list">
            {scorers.map((player) => (
              <li key={player.id}>
                <Link href={`/player/nba/${player.id}?season=${nbaSeasonLabel(season)}`}>{player.name}</Link>
                <span>{(player.values.pts36 ?? 0).toFixed(1)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="panel">
        <div className="section-label"><span>Top 10 Power Rankings</span><span>Ordered purely by Net Rating</span></div>
        <div className="tablewrap">
          <table>
            <caption>Top 10 ordered purely by Net Rating, highest first. No composite formula. Open Teams for the full board.</caption>
            <thead>
              <tr>
                <th>Rank</th>
                <th className="left">Team</th>
                <th><MetricTooltip id="teamRecord" label="Record" /></th>
                <th><MetricTooltip id="teamNet" label="Net Rating" /></th>
                <th><MetricTooltip id="teamOff" label="Offense Rating" /></th>
                <th><MetricTooltip id="teamDef" label="Defense Rating" /></th>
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
      <p className="muted"><MetricTooltip id="teamNet" label="Net Rating" /> stays the headline. <MetricTooltip id="teamOff" label="Offense Rating" /> and <MetricTooltip id="teamDef" label="Defense Rating" /> sit beside it.</p>
    </main>
  );
}
