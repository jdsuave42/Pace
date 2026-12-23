"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { showMetric } from "@/lib/display";
import { PLAIN_LABELS } from "@/lib/labels";
import { initials } from "@/lib/format";
import { answerNbaSearch, SEARCH_EXAMPLES, type HomeAnswer, type SearchContext, type SearchTeam } from "@/lib/nba-search";
import type { AnalyticsPayload, MetricDef, PlayerRow } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";

function previewMetric(metrics: MetricDef[], key: string): MetricDef {
  return metrics.find((metric) => metric.key === key) ?? { key, label: key, digits: 1, kind: "num", higherBetter: true };
}

export default function HomeSearch() {
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [metrics, setMetrics] = useState<MetricDef[]>([]);
  const [teams, setTeams] = useState<SearchTeam[]>([]);
  const [ready, setReady] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/analytics?sport=nba").then((response) => response.json() as Promise<AnalyticsPayload>),
      fetch("/api/power").then((response) => response.json() as Promise<{ teams: TeamPower[] }>),
    ])
      .then(([analytics, power]) => {
        setPlayers(analytics.players);
        setMetrics(analytics.queryMetrics);
        setTeams(power.teams.map((team) => ({
          abbr: team.abbr,
          name: team.name,
          net: team.net,
          off: team.off,
          def: team.def,
          ranks: team.ranks,
        })));
        setReady(true);
      })
      .catch(() => setReady(true));
  }, []);

  const context = useMemo<SearchContext>(() => ({ players, teams, metrics }), [players, teams, metrics]);
  const answer: HomeAnswer = submitted && ready ? answerNbaSearch(submitted, context) : { kind: "idle" };
  const showReject = answer.kind === "reject" && (asked || submitted.length >= 8);

  useEffect(() => {
    const next = query.trim();
    const timer = window.setTimeout(() => setSubmitted(next), 140);
    return () => window.clearTimeout(timer);
  }, [query]);

  function run(next: string) {
    setAsked(true);
    setQuery(next);
    setSubmitted(next.trim());
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    run(query);
  }

  return (
    <section className="site-search card" aria-label="Pace and Pitch NBA search">
      <p className="kicker">NBA search</p>
      <h2>Ask the hardwood desk</h2>
      <p className="muted">Looks up players, teams, comparisons, rate filters, and lineup pages from the NBA data already on this site.</p>
      <form className="site-search-form" onSubmit={onSubmit}>
        <input
          value={query}
          onChange={(event) => {
            setAsked(false);
            setQuery(event.target.value);
          }}
          placeholder="Try Jokic, compare Wemby and Chet, or best 3PT% guards"
          aria-label="Search Pace and Pitch NBA data"
        />
        <button type="submit" className="btn primary">Search</button>
      </form>
      <div className="query-chips" aria-label="Example NBA searches">
        {SEARCH_EXAMPLES.map((example) => (
          <button key={example} type="button" className="chip" onClick={() => run(example)}>{example}</button>
        ))}
      </div>
      {submitted && !ready && <p className="muted">Reading the NBA desk…</p>}
      {answer.kind === "reject" && showReject && (
        <div className="search-reject" role="status">
          <p>{answer.message}</p>
          <div className="query-chips">
            {answer.examples.map((example) => (
              <button key={example} type="button" className="chip" onClick={() => run(example)}>{example}</button>
            ))}
          </div>
        </div>
      )}
      {answer.kind === "shortcut" && (
        <p className="search-line"><Link href={answer.href}>{answer.title}</Link> · {answer.blurb}</p>
      )}
      {answer.kind === "players" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.players.map((player) => (
            <Link className="search-hit" key={player.id} href={`/player/nba/${player.id}`}>
              <span className="mono">{initials(player.name)}</span>
              <span>
                <strong>{player.name}</strong>
                <em>{player.team} · {player.pos}</em>
              </span>
              <span className="num">{showMetric(previewMetric(metrics, "ts"), player.values.ts ?? 0)} TS%</span>
              <span className="num">{(player.values.pts36 ?? 0).toFixed(1)} PTS/36</span>
              <span className="num">{(player.values.ast36 ?? 0).toFixed(1)} AST/36</span>
            </Link>
          ))}
        </div>
      )}
      {answer.kind === "teams" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.teams.map((team) => (
            <Link className="search-hit" key={team.abbr} href={`/teams/${team.abbr}`}>
              <span className="mono">{team.ranks.net}</span>
              <span>
                <strong>{team.abbr} · {team.name}</strong>
                <em>Net Rating rank</em>
              </span>
              <span className="num">{team.net > 0 ? "+" : ""}{team.net.toFixed(1)} Net</span>
              <span className="num">{team.off.toFixed(1)} ORTG</span>
              <span className="num">{team.def.toFixed(1)} DRTG</span>
            </Link>
          ))}
          <p><Link href="/teams">Open Power Rankings</Link></p>
        </div>
      )}
      {answer.kind === "compare" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.players.map((player) => (
            <p key={player.id}>{player.name} · {player.team} · {showMetric(previewMetric(metrics, "ts"), player.values.ts ?? 0)} TS% · {(player.values.pts36 ?? 0).toFixed(1)} PTS/36</p>
          ))}
          <Link className="btn primary" href={answer.href}>Open Player Compare</Link>
        </div>
      )}
      {answer.kind === "lineups" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          <p>{answer.blurb}</p>
          <Link className="btn primary" href={answer.href}>Open NBA Lineup Data</Link>
        </div>
      )}
      {answer.kind === "query" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.summary.length > 0 && <p className="muted">{answer.summary.join(" · ")}</p>}
          {answer.notes.map((note) => <p className="muted" key={note}>{note}</p>)}
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th className="left">Player</th>
                  <th>Club</th>
                  <th>Pos</th>
                  {answer.metrics.map((metric) => <th key={metric.key}>{PLAIN_LABELS[metric.key] ?? metric.label}</th>)}
                </tr>
              </thead>
              <tbody>
                {answer.players.map((player) => (
                  <tr key={player.id}>
                    <td className="left"><Link href={`/player/nba/${player.id}`}>{player.name}</Link></td>
                    <td>{player.team}</td>
                    <td>{player.pos}</td>
                    {answer.metrics.map((metric) => (
                      <td className="stat" key={metric.key}>{showMetric(metric, player.values[metric.key] ?? 0)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {answer.players.length === 0 && <p className="muted">No listed names clear those rate filters.</p>}
          <Link className="btn primary" href={answer.href}>Open these filters in NBA Query Lab</Link>
        </div>
      )}
    </section>
  );
}
