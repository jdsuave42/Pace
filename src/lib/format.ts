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

export function etDateStamp(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value ?? "2026";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function tipParts(parsed: Date): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).formatToParts(parsed);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "";
  return `${pick("weekday")}, ${pick("month")} ${pick("day")} · ${pick("hour")}:${pick("minute")} ${pick("dayPeriod")} ET`;
}

/** Readable NBA tip time in Eastern Time, for example Wed, Dec 23 · 7:00 PM ET. */
export function formatTipoff(value: string | null | undefined, date?: string | null): string {
  const raw = (value ?? "").trim();
  if (!raw) return "";
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime()) && /\d{4}-\d{2}-\d{2}/.test(raw)) return tipParts(parsed);
  const clock = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*([ap]m)$/i);
  const day = (date ?? "").slice(0, 10);
  if (clock && /^\d{4}-\d{2}-\d{2}$/.test(day)) {
    let hour = Number(clock[1]) % 12;
    if (clock[3].toLowerCase() === "pm") hour += 12;
    const minute = clock[2] ?? "00";
    const stamp = new Date(`${day}T${String(hour).padStart(2, "0")}:${minute}:00-05:00`);
    if (!Number.isNaN(stamp.getTime())) return tipParts(stamp);
  }
  return raw;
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
