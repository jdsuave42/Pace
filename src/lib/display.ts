import { fmt, fmtAvg, fmtPct } from "./format";
import type { MetricDef, PlayerRow } from "./types";

export function showMetric(metric: MetricDef, value: number | null | undefined): string {
  if (metric.kind === "pct") return fmtPct(value, metric.digits);
  if (metric.kind === "avg") return fmtAvg(value);
  return fmt(value, metric.digits);
}

export function leagueSpan(players: PlayerRow[], key: string): { min: number; avg: number; max: number } {
  const vals = players.map((p) => p.values[key] ?? 0);
  if (!vals.length) return { min: 0, avg: 0, max: 1 };
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { min, avg, max };
}
