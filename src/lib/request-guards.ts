const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** True only for a real calendar day written as YYYY-MM-DD. */
export function isCalendarDate(value: string): boolean {
  if (!DATE.test(value)) return false;
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (year < 1946 || year > 2100) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Scores may look back one season and a few days ahead, not across the whole archive. */
export function isAllowedScoreDate(value: string, now = new Date()): boolean {
  if (!isCalendarDate(value)) return false;
  const stamp = Date.parse(`${value}T12:00:00Z`);
  const today = Date.parse(`${now.toISOString().slice(0, 10)}T12:00:00Z`);
  return stamp >= today - 400 * DAY_MS && stamp <= today + 14 * DAY_MS;
}

/** BALLDONTLIE NBA club ids are small positive integers. */
export function parseTeamId(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  const id = Number(value);
  if (!Number.isInteger(id) || id < 1 || id > 60) return null;
  return id;
}
