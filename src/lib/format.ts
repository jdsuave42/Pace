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

export function initials(name: string): string {
  const parts = name.replace(/[^A-Za-z\s'-]/g, " ").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

export function percentileColor(pct: number): string {
  const t = Math.max(0, Math.min(99, pct)) / 99;
  // Low: slate blue. Mid: amber. High: green.
  const stops = [
    [61, 90, 128],
    [196, 149, 74],
    [62, 168, 122],
  ];
  const seg = t < 0.5 ? 0 : 1;
  const local = t < 0.5 ? t / 0.5 : (t - 0.5) / 0.5;
  const a = stops[seg];
  const b = stops[seg + 1];
  const rgb = a.map((v, i) => Math.round(v + (b[i] - v) * local));
  return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
}

export function ipFromOuts(ipouts: number): number {
  return ipouts / 3;
}

export function formatIp(ipouts: number): string {
  const whole = Math.floor(ipouts / 3);
  const rem = ipouts % 3;
  return `${whole}.${rem}`;
}
