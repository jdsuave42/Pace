"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSport } from "./AppShell";
import { fmt, fmtAvg, fmtPct, percentileColor } from "@/lib/format";
import type { AnalyticsPayload, MetricDef, MlbRole, PlayerRow } from "@/lib/types";

function cell(metric: MetricDef, value: number): string {
  if (metric.kind === "pct") return fmtPct(value, metric.digits);
  if (metric.kind === "avg") return fmtAvg(value);
  return fmt(value, metric.digits);
}

export default function CompareView() {
  const [sport] = useSport();
  const params = useSearchParams();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [a, setA] = useState(params.get("a") ?? "");
  const [b, setB] = useState(params.get("b") ?? "");

  useEffect(() => {
    const q = new URLSearchParams({ sport });
    if (sport === "mlb") q.set("role", role);
    fetch(`/api/analytics?${q}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        setA((cur) => cur || payload.players[0]?.id || "");
        setB((cur) => cur || payload.players[1]?.id || "");
      });
  }, [sport, role]);

  const left = data?.players.find((p) => p.id === a);
  const right = data?.players.find((p) => p.id === b);

  const maxes = useMemo(() => {
    const out: Record<string, number> = {};
    for (const m of data?.metrics ?? []) {
      out[m.key] = Math.max(...(data?.players.map((p) => Math.abs(p.values[m.key] ?? 0)) ?? [1]), 1);
    }
    return out;
  }, [data]);

  return (
    <main>
      <div className="hero">
        <div>
          <h1>Head to head</h1>
          <p>Same sport, side by side, with differentials and overlapping bars.</p>
        </div>
      </div>
      <div className="toolbar">
        {sport === "mlb" && (
          <>
            <button className={`chip ${role === "hitters" ? "on" : ""}`} onClick={() => setRole("hitters")}>Hitters</button>
            <button className={`chip ${role === "pitchers" ? "on" : ""}`} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <select value={a} onChange={(e) => setA(e.target.value)}>
          {data?.players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}
        </select>
        <select value={b} onChange={(e) => setB(e.target.value)}>
          {data?.players.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.team}</option>)}
        </select>
      </div>
      {left && right && data && (
        <div className="comparegrid">
          <Side player={left} metrics={data.metrics} />
          <Side player={right} metrics={data.metrics} />
          <section className="card" style={{ gridColumn: "1 / -1" }}>
            <h2 style={{ marginTop: 0 }}>Differentials</h2>
            <table>
              <thead>
                <tr><th className="left">Metric</th><th>{left.name}</th><th>{right.name}</th><th>Diff</th></tr>
              </thead>
              <tbody>
                {data.metrics.map((m) => {
                  const lv = left.values[m.key] ?? 0;
                  const rv = right.values[m.key] ?? 0;
                  const diff = lv - rv;
                  const better = m.higherBetter ? diff : -diff;
                  return (
                    <tr key={m.key}>
                      <td className="left">{m.label}</td>
                      <td className="num">{cell(m, lv)}</td>
                      <td className="num">{cell(m, rv)}</td>
                      <td className={better >= 0 ? "diffpos" : "diffneg"}>{diff > 0 ? "+" : ""}{cell(m, diff)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="bars" style={{ marginTop: 16 }}>
              {data.metrics.slice(0, 8).map((m) => (
                <div key={m.key}>
                  <div className="muted">{m.label}</div>
                  <div className="track" style={{ margin: "4px 0" }}>
                    <div className="fill" style={{ width: `${Math.min(100, (Math.abs(left.values[m.key] ?? 0) / maxes[m.key]) * 100)}%`, background: "#e0b15a" }} />
                  </div>
                  <div className="track">
                    <div className="fill" style={{ width: `${Math.min(100, (Math.abs(right.values[m.key] ?? 0) / maxes[m.key]) * 100)}%`, background: "#6ea0d6" }} />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}

function Side({ player, metrics }: { player: PlayerRow; metrics: MetricDef[] }) {
  return (
    <section className="card">
      <h2 style={{ marginTop: 0 }}>{player.name}</h2>
      <p className="muted">{player.team} · {player.pos}</p>
      <div className="bars">
        {metrics.map((m) => {
          const pct = player.percentiles[m.key] ?? 0;
          return (
            <div className="barrow" key={m.key}>
              <span>{m.label}</span>
              <div className="track"><div className="fill" style={{ width: `${pct}%`, background: percentileColor(pct) }} /></div>
              <span>{pct}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
