export type EligibilityInput = {
  id: string;
  activeTeam?: string | null;
  currentMinutes?: number;
};

/** Query Lab keeps a player who is on an active NBA roster or logged minutes this season. */
export function isQueryEligible(player: EligibilityInput): boolean {
  if (player.activeTeam && player.activeTeam !== "—") return true;
  return (player.currentMinutes ?? 0) > 0;
}

export function eligibleIds(players: EligibilityInput[]): Set<string> {
  return new Set(players.filter(isQueryEligible).map((player) => player.id));
}

export function keepEligibleRows<T extends { id: string }>(rows: T[], eligible: Set<string>): T[] {
  return rows.filter((row) => eligible.has(row.id));
}
