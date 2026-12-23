/** Accept live BALLDONTLIE ids, bare positive numbers, and labeled sample ids. */
export function canonicalNbaPlayerId(id: string): string | null {
  const value = id.trim();
  if (/^[1-9]\d*$/.test(value)) return `bdl-${value}`;
  if (/^bdl-[1-9]\d*$/.test(value)) return value;
  if (/^nba-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)) return value;
  return null;
}
