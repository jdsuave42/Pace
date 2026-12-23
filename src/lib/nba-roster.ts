import { hasRealPlayerName } from "./nba-goat-map";
import { isNbaDeskPlayer, nbaClub } from "./nba-teams";

export type TeamStamp = {
  team: string;
  teamName: string;
  date: string;
};

export type TeamChoice = {
  recentTeam?: string | null;
  recentTeamName?: string | null;
  seasonTeam?: string | null;
  seasonTeamName?: string | null;
  activeTeam?: string | null;
  activeTeamName?: string | null;
  currentMinutes?: number;
};

const CLUB = /^[A-Z]{2,3}$/;

export function realClub(abbr: string | null | undefined): string | null {
  const value = (abbr ?? "").trim().toUpperCase();
  if (!CLUB.test(value)) return null;
  return nbaClub(value);
}

/**
 * Current club for a player.
 * The most recent regular-season game wins over season averages, and both win over
 * a possibly stale active-roster team. A missing club stays blank.
 */
export function resolveCurrentTeam(choice: TeamChoice): { team: string; teamName: string } {
  const recent = realClub(choice.recentTeam);
  if (recent) return { team: recent, teamName: choice.recentTeamName?.trim() || recent };
  const season = realClub(choice.seasonTeam);
  if (season) return { team: season, teamName: choice.seasonTeamName?.trim() || season };
  const active = realClub(choice.activeTeam);
  if (active) return { team: active, teamName: choice.activeTeamName?.trim() || active };
  return { team: "—", teamName: "—" };
}

/** Team pages list every named player whose resolved current club is that team, including 0-minute roster players. */
export function onSeasonRoster(player: { team?: string; name?: string }, abbr: string): boolean {
  if (!hasRealPlayerName(player.name)) return false;
  return realClub(player.team) === realClub(abbr);
}

export function namedPlayers<T extends { name?: string; team?: string | null }>(players: T[]): T[] {
  // A dash means the club is unknown (past seasons often carry none). Only a named non-NBA club is dropped.
  return players.filter((player) => hasRealPlayerName(player.name) && (isNbaDeskPlayer(player) || player.team === "—"));
}

export function rememberRecentTeam(
  map: Map<number, TeamStamp>,
  playerId: number,
  team: string | undefined,
  teamName: string | undefined,
  date: string | undefined,
): void {
  const club = realClub(team);
  if (!club || !playerId || !date) return;
  const previous = map.get(playerId);
  if (previous && previous.date > date) return;
  map.set(playerId, { team: club, teamName: teamName?.trim() || club, date });
}
