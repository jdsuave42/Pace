"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { showMetric } from "@/lib/display";
import { PLAIN_LABELS } from "@/lib/labels";
import Monogram from "@/components/Monogram";
import { suggestPlayers } from "@/lib/player-search";
import { answerNbaSearch, SEARCH_EXAMPLES, type HomeAnswer, type SearchContext, type SearchTeam } from "@/lib/nba-search";
import { namedPlayers } from "@/lib/nba-roster";
import type { AnalyticsPayload, MetricDef, PlayerRow } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";
import MetricTooltip from "@/components/MetricTooltip";

function previewMetric(metrics: MetricDef[], key: string): MetricDef {
  return metrics.find((metric) => metric.key === key) ?? { key, label: key, digits: 1, kind: "num", higherBetter: true };
}

const HOME_CHIPS = SEARCH_EXAMPLES.slice(0, 3);

export default function HomeSearch({ seasonQuery = "", initialQuery = "" }: { seasonQuery?: string; initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [submitted, setSubmitted] = useState(initialQuery.trim());
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [metrics, setMetrics] = useState<MetricDef[]>([]);
  const [teams, setTeams] = useState<SearchTeam[]>([]);
  const [ready, setReady] = useState(false);
  const [asked, setAsked] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch(`/api/analytics?sport=nba${seasonQuery ? `&${seasonQuery}` : ""}`).then((response) => response.json() as Promise<AnalyticsPayload>),
      fetch(`/api/power${seasonQuery ? `?${seasonQuery}` : ""}`).then((response) => response.json() as Promise<{ teams: TeamPower[] }>),
    ])
      .then(([analytics, power]) => {
        setPlayers(namedPlayers(analytics.players));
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
  }, [seasonQuery]);

  const context = useMemo<SearchContext>(() => ({ players, teams, metrics }), [players, teams, metrics]);
  const suggestions = useMemo(() => suggestPlayers(players, query, 6), [players, query]);
  const answer: HomeAnswer = submitted && ready ? answerNbaSearch(submitted, context) : { kind: "idle" };
  const showReject = answer.kind === "reject" && (asked || submitted.length >= 8);

  useEffect(() => {
    if (!initialQuery) return;
    setQuery(initialQuery);
    setSubmitted(initialQuery.trim());
    setAsked(true);
  }, [initialQuery]);

  const [dismissed, setDismissed] = useState(false);

  function run(next: string) {
    setAsked(true);
    setDismissed(false);
    setQuery(next);
    setSubmitted(next.trim());
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    run(query);
  }

  return (
    <section className="site-search" aria-label="Pace and Pitch NBA search">
      <form className="site-search-form" onSubmit={onSubmit}>
        <input
          value={query}
          onChange={(event) => {
            setAsked(false);
            setSubmitted("");
            setDismissed(false);
            setQuery(event.target.value);
          }}
          placeholder="Ask the desk: Jokic, compare Wemby and Chet, or best 3PT% guards"
          aria-label="Search Pace and Pitch NBA data"
        />
        <button type="submit" className="btn primary">Search</button>
      </form>
      {!submitted && query.trim() && suggestions.length > 0 && query.trim().split(/\s+/).length <= 2 && (
        <div className="searchresults home-suggest" role="listbox" aria-label="Player suggestions">
          {suggestions.map((player) => (
            <Link key={player.id} href={`/player/nba/${player.id}`} role="option">
              <Monogram name={player.name} team={player.team} />
              {player.name} · {player.team} · {player.pos}
            </Link>
          ))}
        </div>
      )}
      <div className="query-chips" aria-label="Example NBA searches">
        {HOME_CHIPS.map((example) => (
          <button key={example} type="button" className="chip" onClick={() => run(example)}>{example}</button>
        ))}
      </div>
      {submitted && !ready && <p className="muted">Reading the NBA desk…</p>}
      {submitted && ready && answer.kind !== "idle" && !dismissed && (
        <button type="button" className="btn" onClick={() => setDismissed(true)}>Dismiss answer</button>
      )}
      {!dismissed && answer.kind === "reject" && showReject && (
        <div className="search-reject" role="status">
          <p>{answer.message}</p>
          <div className="query-chips">
            {answer.examples.map((example) => (
              <button key={example} type="button" className="chip" onClick={() => run(example)}>{example}</button>
            ))}
          </div>
        </div>
      )}
      {!dismissed && answer.kind === "shortcut" && (
        <p className="search-line"><Link href={answer.href}>{answer.title}</Link> · {answer.blurb}</p>
      )}
      {!dismissed && answer.kind === "players" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.players.map((player) => (
            <div className="search-hit" key={player.id}>
              <Monogram name={player.name} team={player.team} />
              <span>
                <Link href={`/player/nba/${player.id}`}><strong>{player.name}</strong></Link>
                <em>{player.team} · {player.pos}</em>
              </span>
              <span className="num">{showMetric(previewMetric(metrics, "ts"), player.values.ts ?? 0)} <MetricTooltip id="ts" label="TS%" /></span>
              <span className="num">{(player.values.pts36 ?? 0).toFixed(1)} <MetricTooltip id="pts36" label="PTS/36" /></span>
              <span className="num">{(player.values.ast36 ?? 0).toFixed(1)} <MetricTooltip id="ast36" label="AST/36" /></span>
            </div>
          ))}
        </div>
      )}
      {!dismissed && answer.kind === "teams" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.teams.map((team) => (
            <div className="search-hit" key={team.abbr}>
              <Monogram name={team.abbr} team={team.abbr} />
              <span>
                <Link href={`/teams/${team.abbr}`}><strong>{team.abbr} · {team.name}</strong></Link>
                <em>Net Rating rank</em>
              </span>
              <span className="num">{team.net > 0 ? "+" : ""}{team.net.toFixed(1)} <MetricTooltip id="teamNet" label="Net" /></span>
              <span className="num">{team.off.toFixed(1)} <MetricTooltip id="teamOff" label="ORTG" /></span>
              <span className="num">{team.def.toFixed(1)} <MetricTooltip id="teamDef" label="DRTG" /></span>
            </div>
          ))}
          <p><Link href="/teams">Open Power Rankings</Link></p>
        </div>
      )}
      {!dismissed && answer.kind === "compare" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          {answer.players.map((player) => (
            <p key={player.id}>{player.name} · {player.team} · {showMetric(previewMetric(metrics, "ts"), player.values.ts ?? 0)} <MetricTooltip id="ts" label="TS%" /> · {(player.values.pts36 ?? 0).toFixed(1)} <MetricTooltip id="pts36" label="PTS/36" /></p>
          ))}
          <Link className="btn primary" href={answer.href}>Open Player Compare</Link>
        </div>
      )}
      {!dismissed && answer.kind === "lineups" && (
        <div className="search-results">
          <h3>{answer.title}</h3>
          <p>{answer.blurb}</p>
          <Link className="btn primary" href={answer.href}>Open NBA Lineup Data</Link>
        </div>
      )}
      {!dismissed && answer.kind === "query" && (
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
                  {answer.metrics.map((metric) => <th key={metric.key}><MetricTooltip id={metric.key} label={PLAIN_LABELS[metric.key] ?? metric.label} /></th>)}
                </tr>
              </thead>
              <tbody>
                {answer.players.map((player) => (
                  <tr key={player.id}>
                    <td className="left"><Link href={`/player/nba/${player.id}`}>{player.name}</Link></td>
                    <td>{player.team}</td>
                    <td>{player.pos}</td>
                    {answer.metrics.map((metric) => (
                      <td className="stat" key={metric.key}>{showMetric(metric, player.values[metric.key])}</td>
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
