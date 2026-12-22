export type PercentileTier = "low" | "mid" | "high";

export function percentileTier(pct: number): PercentileTier {
  if (pct >= 67) return "high";
  if (pct >= 33) return "mid";
  return "low";
}

export function percentileOrdinal(pct: number): string {
  const value = Math.round(pct);
  const mod100 = value % 100;
  const mod10 = value % 10;
  const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : mod10 === 1 ? "st" : mod10 === 2 ? "nd" : mod10 === 3 ? "rd" : "th";
  return `${value}${suffix}`;
}
