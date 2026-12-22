export type PercentileTier = "low" | "mid" | "high";

export function percentileTier(pct: number): PercentileTier {
  if (pct >= 67) return "high";
  if (pct >= 33) return "mid";
  return "low";
}
