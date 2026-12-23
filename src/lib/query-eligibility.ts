import { isNbaTeamAbbr } from "./nba-teams";

export type EligibilityInput = {
  id: string;
  activeTeam?: string | null;
  currentMinutes?: number;
};

/** Query Lab keeps a player on one of the 30 NBA clubs, including a club with official minutes. */
export function isQueryEligible(player: EligibilityInput): boolean {
  return isNbaTeamAbbr(player.activeTeam);
}

export function eligibleIds(players: EligibilityInput[]): Set<string> {
  return new Set(players.filter(isQueryEligible).map((player) => player.id));
}

export function keepEligibleRows<T extends { id: string }>(rows: T[], eligible: Set<string>): T[] {
  return rows.filter((row) => eligible.has(row.id));
}
