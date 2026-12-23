import { fmt, fmtAvg, fmtPct } from "./format";
import type { MetricDef, PlayerRow } from "./types";

export function showMetric(metric: MetricDef, value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  if (metric.kind === "pct") {
    const text = fmtPct(value, metric.digits);
    return metric.signed && value > 0 ? `+${text}` : text;
  }
  if (metric.kind === "avg") return fmtAvg(value);
  const text = fmt(value, metric.digits);
  return metric.signed && value > 0 ? `+${text}` : text;
}

export function leagueSpan(players: PlayerRow[], key: string): { min: number; avg: number; max: number } {
  const vals = players.map((p) => p.values[key]).filter((value) => Number.isFinite(value));
  if (!vals.length) return { min: 0, avg: 0, max: 1 };
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { min, avg, max };
}
