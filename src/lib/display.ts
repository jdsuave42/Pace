import { fmt, fmtAvg, fmtPct } from "./format";
import type { MetricDef, PlayerRow } from "./types";

export function showMetric(metric: MetricDef, value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  // A value that rounds to zero shows without a minus sign ("0.0%", not "-0.0%").
  const clean = (text: string) => (/^-0(\.0+)?%?$/.test(text) ? text.slice(1) : text);
  if (metric.kind === "pct") {
    const text = clean(fmtPct(value, metric.digits));
    return metric.signed && value > 0 && text !== fmtPct(0, metric.digits) ? `+${text}` : text;
  }
  if (metric.kind === "avg") return fmtAvg(value);
  const text = clean(fmt(value, metric.digits));
  return metric.signed && value > 0 && text !== fmt(0, metric.digits) ? `+${text}` : text;
}

export function leagueSpan(players: PlayerRow[], key: string): { min: number; avg: number; max: number } {
  const vals = players.map((p) => p.values[key]).filter((value) => Number.isFinite(value));
  if (!vals.length) return { min: 0, avg: 0, max: 1 };
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { min, avg, max };
}
