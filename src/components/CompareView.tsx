"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSport } from "./AppShell";
import { PercentileBadge } from "@/components/PercentileBadge";
import MetricTooltip from "@/components/MetricTooltip";
import { leagueSpan, showMetric } from "@/lib/display";
import { metricTier } from "@/lib/percentile";
import type { AnalyticsPayload, MetricDef, MlbRole, PlayerRow } from "@/lib/types";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { nbaSeasonLabel } from "@/lib/season";

export default function CompareView() {
  const [sport] = useSport();
  const params = useSearchParams();
  const { season, seasons, setSeason } = useNbaSeason();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [a, setA] = useState(params.get("a") ?? "");
  const [b, setB] = useState(params.get("b") ?? "");

  useEffect(() => {
    const q = new URLSearchParams({ sport });
    if (sport === "mlb") q.set("role", role);
    if (sport === "nba") q.set("season", nbaSeasonLabel(season));
    fetch(`/api/analytics?${q}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        setA((cur) => cur || payload.players[0]?.id || "");
        setB((cur) => cur || payload.players[1]?.id || "");
      });
  }, [sport, role, season]);

  const left = data?.players.find((p) => p.id === a);
  const right = data?.players.find((p) => p.id === b);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Side by side</p>
          <h1>Compare</h1>
          <p>Two names from the same desk, with the gap between their figures.</p>
        </div>
      </div>
      <div className="toolbar">
        {sport === "nba" && <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />}
        {sport === "mlb" && (
          <>
            <button type="button" className={`chip ${role === "hitters" ? "on" : ""}`} aria-pressed={role === "hitters"} onClick={() => setRole("hitters")}>Hitters</button>
            <button type="button" className={`chip ${role === "pitchers" ? "on" : ""}`} aria-pressed={role === "pitchers"} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <select value={a} onChange={(e) => setA(e.target.value)} aria-label="First player">
          {data?.players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}
        </select>
        <select value={b} onChange={(e) => setB(e.target.value)} aria-label="Second player">
          {data?.players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}
        </select>
      </div>
      {left && right && data && (
        <div className="comparegrid">
          <section className="card" style={{ gridColumn: "1 / -1" }}>
            <h2 style={{ marginTop: 0 }}>Mirrored percentiles</h2>
            <p className="muted">Each bar is the league percentile. The gap is the rate difference, not a counting total.</p>
            {(data.rateMetrics ?? data.metrics).slice(0, 6).map((metric) => {
              const leftPct = left.percentiles[metric.key];
              const rightPct = right.percentiles[metric.key];
              const leftTier = metricTier(metric.key, left.values[metric.key]);
              const rightTier = metricTier(metric.key, right.values[metric.key]);
              return (
              <div className="mirror-row" key={metric.key}>
                {leftPct == null ? <span className="num">—</span> : <PercentileBadge value={leftPct} metricKey={metric.key} metricValue={left.values[metric.key]} />}
                <div className="leftbar">{leftPct == null ? null : <div className={`fill ${leftTier ?? ""}`} style={{ width: `${leftPct}%` }} />}</div>
                <strong>{sport === "nba" ? <MetricTooltip id={metric.key} label={metric.label} /> : metric.label}</strong>
                <div className="rightbar">{rightPct == null ? null : <div className={`fill ${rightTier ?? ""}`} style={{ width: `${rightPct}%` }} />}</div>
                {rightPct == null ? <span className="num">—</span> : <PercentileBadge value={rightPct} metricKey={metric.key} metricValue={right.values[metric.key]} />}
              </div>
              );
            })}
          </section>
          <Side player={left} metrics={data.metrics} players={data.players} sport={sport} />
          <Side player={right} metrics={data.metrics} players={data.players} sport={sport} />
          <section className="card" style={{ gridColumn: "1 / -1" }}>
            <h2 style={{ marginTop: 0 }}>Split comparison</h2>
            {data.metrics.slice(0, 8).map((m) => {
              const span = leagueSpan(data.players, m.key);
              const width = span.max - span.min || 1;
              const leftValue = left.values[m.key];
              const rightValue = right.values[m.key];
              const lw = leftValue == null ? 0 : Math.max(4, ((leftValue - span.min) / width) * 100);
              const rw = rightValue == null ? 0 : Math.max(4, ((rightValue - span.min) / width) * 100);
              return (
                <div className="split" key={m.key}>
                  <div>
                    <div className="muted">{showMetric(m, left.values[m.key])}</div>
                    <div className="leftbar"><div className="fill" style={{ width: `${Math.min(100, lw)}%` }} /></div>
                  </div>
                  <div style={{ textAlign: "center" }}>{sport === "nba" ? <MetricTooltip id={m.key} label={m.label} /> : m.label}</div>
                  <div>
                    <div className="muted">{showMetric(m, right.values[m.key])}</div>
                    <div className="rightbar"><div className="fill" style={{ width: `${Math.min(100, rw)}%`, background: "var(--ink)" }} /></div>
                  </div>
                </div>
              );
            })}
            <div className="tablewrap" style={{ marginTop: 18 }}>
            <table>
              <thead>
                <tr><th className="left">Figure</th><th>{left.name}</th><th>{right.name}</th><th>Gap</th></tr>
              </thead>
              <tbody>
                {(sport === "nba" ? (data.rateMetrics ?? data.metrics) : data.metrics).map((m) => {
                  const lv = left.values[m.key];
                  const rv = right.values[m.key];
                  const diff = lv == null || rv == null ? null : lv - rv;
                  const better = diff == null ? 0 : m.higherBetter ? diff : -diff;
                  return (
                    <tr key={m.key}>
                      <td className="left">{sport === "nba" ? <MetricTooltip id={m.key} label={m.label} /> : m.label}</td>
                      <td className="stat">{showMetric(m, lv)}</td>
                      <td className="stat">{showMetric(m, rv)}</td>
                      <td className={`stat ${diff == null ? "" : better >= 0 ? "diffpos" : "diffneg"}`}>{diff == null ? "—" : gapLabel(m, diff)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function gapLabel(metric: MetricDef, diff: number): string {
  const text = showMetric(metric, diff);
  if (!metric.signed && diff > 0) return `+${text}`;
  return text;
}

function Side({ player, metrics, players, sport }: { player: PlayerRow; metrics: MetricDef[]; players: PlayerRow[]; sport: string }) {
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>{player.name}</h2>
      <p className="muted">{player.team} · {player.pos}</p>
      <div className="ranges" style={{ marginTop: 14 }}>
        {metrics.slice(0, 8).map((m) => {
          const span = leagueSpan(players, m.key);
          const value = player.values[m.key];
          const width = span.max - span.min || 1;
          const left = value == null ? 0 : ((value - span.min) / width) * 100;
          return (
            <div className="rangestrip" key={m.key}>
              <span>{sport === "nba" ? <MetricTooltip id={m.key} label={m.label} /> : m.label}</span>
              <div className="rangestrip-track" aria-hidden="true">
                {value == null ? null : <b className="dot" style={{ left: `${Math.max(0, Math.min(100, left))}%` }} />}
              </div>
              <span className="num">{showMetric(m, value)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
