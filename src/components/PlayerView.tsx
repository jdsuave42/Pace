"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import MetricHint from "@/components/MetricHint";
import { BRAND, socialLabel } from "@/lib/brand";
import { leagueSpan, showMetric } from "@/lib/display";
import { initials } from "@/lib/format";
import { NBA_HELD_METRICS } from "@/lib/metrics";
import type { AnalyticsPayload, MetricDef, PlayerRow, Sport } from "@/lib/types";

export default function PlayerView({ sport, id }: { sport: Sport; id: string }) {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [player, setPlayer] = useState<PlayerRow | null>(null);
  const [share, setShare] = useState(false);
  const [scope, setScope] = useState<"league" | "position">("league");

  useEffect(() => {
    const roles = sport === "mlb" ? ["hitters", "pitchers"] : [""];
    (async () => {
      for (const role of roles) {
        const params = new URLSearchParams({ sport });
        if (role) params.set("role", role);
        const payload = (await fetch(`/api/analytics?${params}`).then((r) => r.json())) as AnalyticsPayload;
        const found = payload.players.find((p) => p.id === id);
        if (found) {
          setData(payload);
          setPlayer(found);
          return;
        }
      }
      setPlayer(null);
    })().catch(() => setPlayer(null));
  }, [sport, id]);

  useEffect(() => {
    if (!share) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [share]);

  const headlines = useMemo(() => {
    if (!data) return [];
    const preferred = sport === "nba" ? ["pts36", "ts", "ast36", "rts"] : data.role === "pitchers" ? ["era", "fip", "whip", "k9"] : ["ops", "woba", "obp", "opsPlus"];
    const pool = data.rateMetrics ?? data.profileMetrics ?? data.metrics;
    return preferred.map((key) => pool.find((m) => m.key === key)).filter((m): m is MetricDef => Boolean(m));
  }, [data, sport]);

  if (!player || !data) {
    return <main><p className="muted">Opening the scouting ledger…</p></main>;
  }

  const peers = data.players.filter((row) => row.pos === player.pos).length;
  const profileMetrics = data.profileMetrics ?? data.rateMetrics ?? data.metrics;
  const playingTime = sport === "nba"
    ? `${player.values.gp ?? 0} GP · ${(player.values.min ?? 0).toFixed(1)} MIN`
    : data.role === "pitchers"
      ? `${(player.values.ip ?? 0).toFixed(1)} IP`
      : `${player.values.pa ?? 0} PA`;

  return (
    <main>
      <div className="hero">
        <div className="playerhead">
          <div className="mono">{initials(player.name)}</div>
          <div>
            <p className="kicker">Scouting ledger</p>
            <h1 className="profile-name">{player.name}</h1>
            <p className="muted">{player.teamName} · {player.team} · {player.pos} · {playingTime} · {data.seasonLabel}</p>
            <span className={`statusline ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>
          </div>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn primary" onClick={() => setShare(true)}>Share card</button>
        <Link className="btn" href={`/compare?sport=${sport}&a=${player.id}`}>Compare</Link>
        {sport === "nba" && <Link className="btn" href="/nba/query">NBA Query Lab</Link>}
        {sport === "mlb" && <Link className="btn" href="/mlb/query">MLB Query Lab</Link>}
      </div>
      <div className="headlines">
        {headlines.map((m) => (
          <div className="headline" key={m.key}>
            <MetricHint glossaryId={m.glossaryId} label={m.label} />
            <strong>{showMetric(m, player.values[m.key] ?? 0)}</strong>
          </div>
        ))}
      </div>
      {sport === "nba" && (
        <section className="card percentile-card">
          <div className="percentile-head">
            <div>
              <h2>Percentile ledger</h2>
              <p className="muted">
                Each strip runs from the 0th to the 99th percentile. The dot farther right is the better result.
                Turnover rate is inverted, so a lower TOV% earns the higher percentile.
              </p>
            </div>
            <div className="desk" role="group" aria-label="Percentile comparison group">
              <button type="button" className={scope === "league" ? "on" : ""} aria-pressed={scope === "league"} onClick={() => setScope("league")}>League percentile</button>
              <button type="button" className={scope === "position" ? "on" : ""} aria-pressed={scope === "position"} onClick={() => setScope("position")}>Positional percentile</button>
            </div>
          </div>
          <p className="muted">
            {scope === "league"
              ? `League percentiles compare this player with all ${data.players.length} names on the current NBA desk.`
              : `Positional percentiles compare this player with the ${peers} listed ${player.pos} names.`}
          </p>
          <div className="percentile-list">
            {profileMetrics.map((metric) => {
              const value = player.values[metric.key] ?? 0;
              const pct = scope === "league"
                ? player.percentiles[metric.key] ?? 0
                : player.positionalPercentiles?.[metric.key] ?? 0;
              return (
                <div className="percentile-row" key={metric.key}>
                  <MetricHint glossaryId={metric.glossaryId} label={metric.label} />
                  <span className="num">{showMetric(metric, value)}</span>
                  <div className="percentile-track" aria-hidden="true">
                    <i className="avg" style={{ left: "50%" }} />
                    <b className="dot" style={{ left: `${pct}%` }} />
                  </div>
                  <strong className="num">{pct}</strong>
                  <span className="visually-hidden">
                    {metric.label} {showMetric(metric, value)}, {pct}th {scope === "league" ? "league" : "positional"} percentile
                  </span>
                </div>
              );
            })}
          </div>
          <div className="held-back">
            <h3>Defined, not scored on this desk</h3>
            <p className="muted">These glossary rates need club totals, opponent totals, or possession tracking. Pace & Pitch leaves them blank rather than inventing a player number.</p>
            <ul>
              {NBA_HELD_METRICS.map((item) => (
                <li key={item.label}>
                  <Link href={`/glossary#${item.glossaryId}`}>{item.label}</Link>
                  <span>{item.reason}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <div className="ledger-grid">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Range against the field</h2>
          <p className="muted">Each strip runs from the lowest listed figure to the highest. The tick is the average. The dot is this player.</p>
          <div className="ranges" style={{ marginTop: 16 }}>
            {profileMetrics.map((m) => {
              const span = leagueSpan(data.players, m.key);
              const value = player.values[m.key] ?? 0;
              const width = span.max - span.min || 1;
              const left = ((value - span.min) / width) * 100;
              const avgLeft = ((span.avg - span.min) / width) * 100;
              return (
                <div className="rangestrip" key={m.key}>
                  <MetricHint glossaryId={m.glossaryId} label={m.label} />
                  <div className="rangestrip-track" aria-hidden="true">
                    <i className="avg" style={{ left: `${avgLeft}%` }} />
                    <b className="dot" style={{ left: `${Math.max(0, Math.min(100, left))}%` }} />
                  </div>
                  <span className="num">{showMetric(m, value)}</span>
                  <span className="visually-hidden">
                    {m.label} {showMetric(m, value)}, field low {showMetric(m, span.min)}, average {showMetric(m, span.avg)}, high {showMetric(m, span.max)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Profile</h2>
          <p className="muted">A six-axis reading of this player against the listed field.</p>
          <ProfileRadar player={player} players={data.players} metrics={profileMetrics} sport={sport} />
        </section>
      </div>
      {share && (
        <div className="modalback" onClick={() => setShare(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
            <div className="share">
              <img className="share-emblem" src="/images/pace-and-pitch-emblem.png" alt="" width={72} height={72} />
              <div className="kicker">{sport === "nba" ? "Hardwood desk" : "Ballpark desk"}</div>
              <h2 id="share-title">{player.name}</h2>
              <div className="muted">{player.team} · {player.pos} · {data.seasonLabel}</div>
              <div className="sharegrid">
                {headlines.concat(profileMetrics.filter((m) => !headlines.some((h) => h.key === m.key))).slice(0, 8).map((m) => (
                  <div key={m.key}>
                    <div className="muted">{m.label}</div>
                    <strong className="num">{showMetric(m, player.values[m.key] ?? 0)}</strong>
                  </div>
                ))}
              </div>
              <div className="stamp">{BRAND.watermark}</div>
              <div className="muted" style={{ marginTop: 8 }}>{socialLabel()}</div>
            </div>
            <div className="actions">
              <button type="button" className="btn" onClick={() => setShare(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function ProfileRadar({ player, players, metrics, sport }: { player: PlayerRow; players: PlayerRow[]; metrics: MetricDef[]; sport: Sport }) {
  const axes = (sport === "nba"
    ? ["ts", "astTo", "reb36", "stocks36", "tpar", "tovPct"]
    : metrics.slice(0, 6).map((m) => m.key)
  ).map((key) => metrics.find((m) => m.key === key)).filter((m): m is MetricDef => Boolean(m));
  const cx = 160;
  const cy = 150;
  const r = 96;
  const points = axes.map((m, i) => {
    const span = leagueSpan(players, m.key);
    const raw = player.values[m.key] ?? 0;
    let t = (raw - span.min) / ((span.max - span.min) || 1);
    if (!m.higherBetter) t = 1 - t;
    const angle = (-Math.PI / 2) + (i * 2 * Math.PI) / axes.length;
    return {
      label: m.label,
      x: cx + Math.cos(angle) * r * Math.max(0.08, t),
      y: cy + Math.sin(angle) * r * Math.max(0.08, t),
      lx: cx + Math.cos(angle) * (r + 22),
      ly: cy + Math.sin(angle) * (r + 22),
      ox: cx + Math.cos(angle) * r,
      oy: cy + Math.sin(angle) * r,
    };
  });
  const poly = points.map((p) => `${p.x},${p.y}`).join(" ");
  const ring = points.map((p) => `${p.ox},${p.oy}`).join(" ");

  return (
    <svg className="radar" viewBox="0 0 320 300" role="img" aria-label={`${player.name} six-axis profile`}>
      <polygon points={ring} fill="#f7f5f0" stroke="#e2ddd3" />
      {points.map((p) => (
        <line key={p.label} x1={cx} y1={cy} x2={p.ox} y2={p.oy} stroke="#e2ddd3" />
      ))}
      <polygon points={poly} fill="color-mix(in srgb, var(--accent) 22%, white)" stroke="var(--accent)" strokeWidth="2" />
      {points.map((p) => (
        <text key={`${p.label}-label`} x={p.lx} y={p.ly} textAnchor="middle" fontSize="11" fill="#1e293b">{p.label}</text>
      ))}
    </svg>
  );
}
