const LOWER_IS_BETTER = new Set(["def", "oTov", "dEfg", "dFtr", "passTov", "sTov", "dTs"]);
const NEUTRAL = new Set(["pace"]);

export type DeltaTone = "better" | "worse" | "flat";

export function lineupDelta(value: number, reference: number): number | null {
  if (!Number.isFinite(value) || !Number.isFinite(reference)) return null;
  return Math.round((value - reference) * 10) / 10;
}

export function formatLineupDelta(delta: number): string {
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0) return "0.0";
  return `${rounded > 0 ? "+" : ""}${rounded.toFixed(1)}`;
}

export function lineupDeltaTone(key: string, delta: number): DeltaTone {
  const rounded = Math.round(delta * 10) / 10;
  if (rounded === 0 || NEUTRAL.has(key)) return "flat";
  const better = LOWER_IS_BETTER.has(key) ? rounded < 0 : rounded > 0;
  return better ? "better" : "worse";
}

/** Prefer the all-on row as the comparison baseline. Fall back to club overall. */
export function lineupReferenceCombo<T extends { id: string; on: string[]; off: string[]; rates: unknown }>(combos: T[]): T | null {
  const onRow = combos.find((combo) => combo.id !== "club" && combo.on.length > 0 && combo.off.length === 0 && combo.rates);
  if (onRow) return onRow;
  return combos.find((combo) => combo.id === "club" && combo.rates) ?? null;
}
