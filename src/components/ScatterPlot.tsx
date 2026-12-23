"use client";

import { useMemo, useState } from "react";
import { showMetric } from "@/lib/display";
import type { MetricDef, PlayerRow } from "@/lib/types";

export default function ScatterPlot({
  players,
  metrics,
  xKey,
  yKey,
  highlightIds = [],
}: {
  players: PlayerRow[];
  metrics: MetricDef[];
  xKey: string;
  yKey: string;
  highlightIds?: string[];
}) {
  const [hover, setHover] = useState<PlayerRow | null>(null);
  const xMetric = metrics.find((m) => m.key === xKey) ?? metrics[0];
  const yMetric = metrics.find((m) => m.key === yKey) ?? metrics[1];

  const plotted = useMemo(
    () => players.filter((player) => Number.isFinite(player.values[xMetric.key]) && Number.isFinite(player.values[yMetric.key])),
    [players, xMetric.key, yMetric.key],
  );
  const chart = useMemo(() => {
    const xs = plotted.map((p) => p.values[xMetric.key] as number);
    const ys = plotted.map((p) => p.values[yMetric.key] as number);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const avgX = xs.reduce((a, b) => a + b, 0) / (xs.length || 1);
    const avgY = ys.reduce((a, b) => a + b, 0) / (ys.length || 1);
    const padX = (maxX - minX) * 0.08 || 1;
    const padY = (maxY - minY) * 0.08 || 1;
    return { minX: minX - padX, maxX: maxX + padX, minY: minY - padY, maxY: maxY + padY, avgX, avgY };
  }, [plotted, xMetric.key, yMetric.key]);

  const W = 860;
  const H = 500;
  const L = 64;
  const B = 48;
  const x = (v: number) => L + ((v - chart.minX) / (chart.maxX - chart.minX || 1)) * (W - L - 24);
  const y = (v: number) => 24 + (1 - (v - chart.minY) / (chart.maxY - chart.minY || 1)) * (H - B - 24);
  // Label highlighted names first, then outliers, and skip any label that would sit on top of
  // one already placed or on a quadrant caption.
  const labelled = (() => {
    const wanted = plotted.filter((p) => highlightIds.includes(p.id) || hover?.id === p.id || plotted.length <= 40 || isOutlier(p, plotted, xMetric.key, yMetric.key));
    wanted.sort((a, b) => Number(highlightIds.includes(b.id) || hover?.id === b.id) - Number(highlightIds.includes(a.id) || hover?.id === a.id));
    const boxes: Array<[number, number, number, number]> = [
      [L, 24, L + 230, 48],
      [W - 214, 24, W - 24, 48],
      [L, H - B - 24, L + 230, H - B],
      [W - 214, H - B - 24, W - 24, H - B],
    ];
    const placed = new Set<string>();
    for (const p of wanted) {
      const name = p.name.split(" ").slice(-1)[0] ?? "";
      const width = name.length * 6.4;
      const px = x(p.values[xMetric.key]);
      // Names near the right edge sit to the left of their dot so they are never cut off.
      const left = px + 7 + width > W - 24 ? px - 7 - width : px + 7;
      const base = y(p.values[yMetric.key]) - 6;
      const box: [number, number, number, number] = [left, base - 11, left + width, base + 2];
      const pinned = highlightIds.includes(p.id) || hover?.id === p.id;
      const clash = boxes.some((other) => box[0] < other[2] && box[2] > other[0] && box[1] < other[3] && box[3] > other[1]);
      if (clash && !pinned) continue;
      boxes.push(box);
      placed.add(p.id);
    }
    return placed;
  })();
  const gridX = [0.25, 0.5, 0.75].map((t) => chart.minX + (chart.maxX - chart.minX) * t);
  const gridY = [0.25, 0.5, 0.75].map((t) => chart.minY + (chart.maxY - chart.minY) * t);

  return (
    <div className="scatter">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${xMetric.label} versus ${yMetric.label}`}>
        <rect className="scatter-plot" x={L} y={24} width={W - L - 24} height={H - B - 24} />
        {gridX.map((v) => (
          <g key={`gx-${v}`}>
            <line className="scatter-grid" x1={x(v)} x2={x(v)} y1={24} y2={H - B} />
            <text className="scatter-tick" x={x(v)} y={H - B + 16} textAnchor="middle">{showMetric(xMetric, v)}</text>
          </g>
        ))}
        {gridY.map((v) => (
          <g key={`gy-${v}`}>
            <line className="scatter-grid" x1={L} x2={W - 24} y1={y(v)} y2={y(v)} />
            <text className="scatter-tick" x={L - 8} y={y(v) + 4} textAnchor="end">{showMetric(yMetric, v)}</text>
          </g>
        ))}
        <line className="scatter-avg" x1={x(chart.avgX)} x2={x(chart.avgX)} y1={24} y2={H - B} strokeDasharray="3 4" />
        <line className="scatter-avg" x1={L} x2={W - 24} y1={y(chart.avgY)} y2={y(chart.avgY)} strokeDasharray="3 4" />
        {plotted.map((p) => {
          const cx = x(p.values[xMetric.key]);
          const cy = y(p.values[yMetric.key]);
          return (
            <g key={p.id} onMouseEnter={() => setHover(p)} onMouseLeave={() => setHover(null)} onClick={() => setHover((current) => (current?.id === p.id ? null : p))}>
              <circle cx={cx} cy={cy} r={hover?.id === p.id || highlightIds.includes(p.id) ? 7 : 4} fill={highlightIds.includes(p.id) ? "var(--ink)" : "var(--accent)"} />
              {labelled.has(p.id) && (
                <text
                  className="scatter-label"
                  x={cx + 7 + (p.name.split(" ").slice(-1)[0] ?? "").length * 6.4 > W - 24 ? cx - 7 : cx + 7}
                  textAnchor={cx + 7 + (p.name.split(" ").slice(-1)[0] ?? "").length * 6.4 > W - 24 ? "end" : "start"}
                  y={cy - 6}
                  fontSize="11"
                >
                  {p.name.split(" ").slice(-1)[0]}
                </text>
              )}
              <title>{p.name}</title>
            </g>
          );
        })}
        <text className="scatter-label" x={L + 8} y={40} fontSize="11">Low Volume / High Efficiency</text>
        <text className="scatter-label" x={W - 210} y={40} fontSize="11">High Volume / High Efficiency</text>
        <text className="scatter-label" x={L + 8} y={H - B - 8} fontSize="11">Low Volume / Low Efficiency</text>
        <text className="scatter-label" x={W - 210} y={H - B - 8} fontSize="11">High Volume / Low Efficiency</text>
        <text className="scatter-axis" x={W / 2} y={H - 12} fontSize="13" textAnchor="middle">{xMetric.label}</text>
        <text className="scatter-axis" x={16} y={H / 2} fontSize="13" transform={`rotate(-90 16 ${H / 2})`} textAnchor="middle">{yMetric.label}</text>
        {hover && (() => {
          const cx = x(hover.values[xMetric.key]);
          const cy = y(hover.values[yMetric.key]);
          const boxW = 292;
          const boxX = Math.min(Math.max(L + 8, cx - 20), W - boxW - 16);
          const boxY = cy > 90 ? cy - 58 : cy + 12;
          return (
            <g>
              <rect x={boxX} y={boxY} width={boxW} height={44} fill="#1e293b" />
              <text className="chart-tooltip" x={boxX + 10} y={boxY + 18} fill="#ffffff">
                {hover.name}
              </text>
              <text className="chart-tooltip" x={boxX + 10} y={boxY + 34} fill="#ffffff">
                {showMetric(xMetric, hover.values[xMetric.key])} {xMetric.label} · {showMetric(yMetric, hover.values[yMetric.key])} {yMetric.label}
              </text>
            </g>
          );
        })()}
      </svg>
      <p className="hint">
        {plotted.length === 0
          ? "No listed names have both selected figures."
          : `Ink crosshairs mark the average of the names shown. ${hover ? `${hover.name}: ${showMetric(xMetric, hover.values[xMetric.key])} ${xMetric.label}, ${showMetric(yMetric, hover.values[yMetric.key])} ${yMetric.label}` : "Point at a mark for the player line."}`}
      </p>
    </div>
  );
}

function isOutlier(player: PlayerRow, rows: PlayerRow[], xKey: string, yKey: string): boolean {
  const xs = rows.map((row) => row.values[xKey]).filter((value): value is number => Number.isFinite(value));
  const ys = rows.map((row) => row.values[yKey]).filter((value): value is number => Number.isFinite(value));
  const x = player.values[xKey];
  const y = player.values[yKey];
  if (!Number.isFinite(x) || !Number.isFinite(y) || xs.length < 4) return false;
  const xSorted = [...xs].sort((a, b) => a - b);
  const ySorted = [...ys].sort((a, b) => a - b);
  const edge = Math.max(1, Math.floor(rows.length * 0.04));
  return x <= xSorted[edge] || x >= xSorted[xSorted.length - 1 - edge] || y <= ySorted[edge] || y >= ySorted[ySorted.length - 1 - edge];
}
