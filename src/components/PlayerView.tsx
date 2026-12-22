"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BRAND, socialLabel } from "@/lib/brand";
import { fmt, fmtAvg, fmtPct, initials, percentileColor } from "@/lib/format";
import type { AnalyticsPayload, MetricDef, PlayerRow, Sport } from "@/lib/types";

function cell(metric: MetricDef, value: number): string {
  if (metric.kind === "pct") return fmtPct(value, metric.digits);
  if (metric.kind === "avg") return fmtAvg(value);
  return fmt(value, metric.digits);
}

export default function PlayerView({ sport, id }: { sport: Sport; id: string }) {
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [player, setPlayer] = useState<PlayerRow | null>(null);
  const [share, setShare] = useState(false);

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

  if (!player || !data) {
    return <main><p className="muted">Loading player…</p></main>;
  }

  return (
    <main>
      <div className="card">
        <div className="playerhead">
          <div className="mono">{initials(player.name)}</div>
          <div>
            <h1 style={{ margin: 0 }}>{player.name}</h1>
            <p className="muted">{player.teamName} · {player.team} · {player.pos} · {data.seasonLabel}</p>
            <span className={`pill ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>
          </div>
        </div>
        <div className="actions">
          <button className="btn primary" onClick={() => setShare(true)}>Share card</button>
          <Link className="btn" href={`/compare?sport=${sport}&a=${player.id}`}>Compare</Link>
        </div>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <h2 style={{ marginTop: 0 }}>Percentile bars</h2>
        <div className="bars">
          {data.metrics.map((m) => {
            const pct = player.percentiles[m.key] ?? 0;
            return (
              <div className="barrow" key={m.key}>
                <span>{m.label}</span>
                <div className="track"><div className="fill" style={{ width: `${pct}%`, background: percentileColor(pct) }} /></div>
                <span className="num">{cell(m, player.values[m.key] ?? 0)}</span>
              </div>
            );
          })}
        </div>
      </div>
      {share && (
        <div className="modalback" onClick={() => setShare(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="share">
              <div className="muted">{BRAND.name}</div>
              <h2>{player.name}</h2>
              <div className="muted">{player.team} · {player.pos} · {data.seasonLabel}</div>
              <div className="sharegrid">
                {data.metrics.slice(0, 8).map((m) => (
                  <div key={m.key}>
                    <div className="muted">{m.label}</div>
                    <strong className="num">{cell(m, player.values[m.key] ?? 0)}</strong>
                    <div className="muted">{player.percentiles[m.key]} pct</div>
                  </div>
                ))}
              </div>
              <div className="watermark">{BRAND.watermark} · {socialLabel()}</div>
            </div>
            <div className="actions">
              <button className="btn" onClick={() => setShare(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
