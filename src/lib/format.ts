export function fmt(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(digits);
}

export function fmtPct(value: number | null | undefined, digits = 1): string {
  if (value == null || Number.isNaN(value)) return "—";
  return `${(value * 100).toFixed(digits)}%`;
}

export function fmtAvg(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return value.toFixed(3).replace(/^0/, "");
}

export function gameScoreLabel(status: string, score: number): string {
  const text = status.toLowerCase();
  const underway = /final|live|progress|half|end of|qtr|quarter|\bot\b|\bq[1-4]\b/.test(text);
  if (!underway) return "—";
  return String(score);
}

export function initials(name: string): string {
  const parts = name.replace(/[^A-Za-z\s'-]/g, " ").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function ipFromOuts(ipouts: number): number {
  return ipouts / 3;
}

export function formatIp(ipouts: number): string {
  const whole = Math.floor(ipouts / 3);
  const rem = ipouts % 3;
  return `${whole}.${rem}`;
}
