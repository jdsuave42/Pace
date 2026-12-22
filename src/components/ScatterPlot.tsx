"use client";

import { useMemo, useState } from "react";
import { fmt, fmtAvg, fmtPct } from "@/lib/format";
import type { MetricDef, PlayerRow } from "@/lib/types";

function show(metric: MetricDef, value: number): string {
  if (metric.kind === "pct") return fmtPct(value, metric.digits);
  if (metric.kind === "avg") return fmtAvg(value);
  return fmt(value, metric.digits);
}

export default function ScatterPlot({
  players,
  metrics,
  xKey,
  yKey,
}: {
  players: PlayerRow[];
  metrics: MetricDef[];
  xKey: string;
  yKey: string;
}) {
  const [hover, setHover] = useState<PlayerRow | null>(null);
  const xMetric = metrics.find((m) => m.key === xKey) ?? metrics[0];
  const yMetric = metrics.find((m) => m.key === yKey) ?? metrics[1];

  const chart = useMemo(() => {
    const xs = players.map((p) => p.values[xMetric.key] ?? 0);
    const ys = players.map((p) => p.values[yMetric.key] ?? 0);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const avgX = xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
    const avgY = ys.reduce((a, b) => a + b, 0) / (ys.length || 1);
    const padX = (maxX - minX) * 0.08 || 1;
    const padY = (maxY - minY) * 0.08 || 1;
    return { minX: minX - padX, maxX: maxX + padX, minY: minY - padY, maxY: maxY + padY, avgX, avgY };
  }, [players, xMetric.key, yMetric.key]);

  const W = 720;
  const H = 420;
  const L = 52;
  const B = 36;
  const x = (v: number) => L + ((v - chart.minX) / (chart.maxX - chart.minX || 1)) * (W - L - 16);
  const y = (v: number) => 16 + (1 - (v - chart.minY) / (chart.maxY - chart.minY || 1)) * (H - B - 16);

  return (
    <div className="scatter">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${xMetric.label} versus ${yMetric.label}`}>
        <line x1={x(chart.avgX)} x2={x(chart.avgX)} y1={16} y2={H - B} stroke="#3a4658" strokeDasharray="4 4" />
        <line x1={L} x2={W - 16} y1={y(chart.avgY)} y2={y(chart.avgY)} stroke="#3a4658" strokeDasharray="4 4" />
        {players.map((p) => (
          <g key={p.id} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)}>
            <circle cx={x(p.values[xMetric.key] ?? 0)} cy={y(p.values[yMetric.key] ?? 0)} r={hover?.id === p.id ? 6 : 4} fill="#e0b15a" opacity={0.9} />
            {(players.length <= 70 || hover?.id === p.id) && (
              <text x={x(p.values[xMetric.key] ?? 0) + 6} y={y(p.values[yMetric.key] ?? 0) - 6} fill="#c5d0e0" fontSize="10">
                {p.name.split(" ").slice(-1)[0]}
              </text>
            )}
          </g>
        ))}
        <text x={W / 2} y={H - 8} fill="#93a0b5" fontSize="12" textAnchor="middle">{xMetric.label}</text>
        <text x={14} y={H / 2} fill="#93a0b5" fontSize="12" transform={`rotate(-90 14 ${H / 2})`} textAnchor="middle">{yMetric.label}</text>
      </svg>
      <p className="hint">
        Dashed lines mark the board average. {hover ? `${hover.name}: ${show(xMetric, hover.values[xMetric.key])} ${xMetric.label}, ${show(yMetric, hover.values[yMetric.key])} ${yMetric.label}` : "Hover a point for the player line."}
      </p>
    </div>
  );
}
