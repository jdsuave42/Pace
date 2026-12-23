/** The 30 standard NBA clubs. BALLDONTLIE ids 1–30 match these abbreviations. */
export const NBA_TEAMS = [
  { id: 1, abbr: "ATL", name: "Atlanta Hawks" },
  { id: 2, abbr: "BOS", name: "Boston Celtics" },
  { id: 3, abbr: "BKN", name: "Brooklyn Nets" },
  { id: 4, abbr: "CHA", name: "Charlotte Hornets" },
  { id: 5, abbr: "CHI", name: "Chicago Bulls" },
  { id: 6, abbr: "CLE", name: "Cleveland Cavaliers" },
  { id: 7, abbr: "DAL", name: "Dallas Mavericks" },
  { id: 8, abbr: "DEN", name: "Denver Nuggets" },
  { id: 9, abbr: "DET", name: "Detroit Pistons" },
  { id: 10, abbr: "GSW", name: "Golden State Warriors" },
  { id: 11, abbr: "HOU", name: "Houston Rockets" },
  { id: 12, abbr: "IND", name: "Indiana Pacers" },
  { id: 13, abbr: "LAC", name: "LA Clippers" },
  { id: 14, abbr: "LAL", name: "Los Angeles Lakers" },
  { id: 15, abbr: "MEM", name: "Memphis Grizzlies" },
  { id: 16, abbr: "MIA", name: "Miami Heat" },
  { id: 17, abbr: "MIL", name: "Milwaukee Bucks" },
  { id: 18, abbr: "MIN", name: "Minnesota Timberwolves" },
  { id: 19, abbr: "NOP", name: "New Orleans Pelicans" },
  { id: 20, abbr: "NYK", name: "New York Knicks" },
  { id: 21, abbr: "OKC", name: "Oklahoma City Thunder" },
  { id: 22, abbr: "ORL", name: "Orlando Magic" },
  { id: 23, abbr: "PHI", name: "Philadelphia 76ers" },
  { id: 24, abbr: "PHX", name: "Phoenix Suns" },
  { id: 25, abbr: "POR", name: "Portland Trail Blazers" },
  { id: 26, abbr: "SAC", name: "Sacramento Kings" },
  { id: 27, abbr: "SAS", name: "San Antonio Spurs" },
  { id: 28, abbr: "TOR", name: "Toronto Raptors" },
  { id: 29, abbr: "UTA", name: "Utah Jazz" },
  { id: 30, abbr: "WAS", name: "Washington Wizards" },
] as const;

const NBA_ABBRS = new Set<string>(NBA_TEAMS.map((team) => team.abbr));
const NBA_IDS = new Set<number>(NBA_TEAMS.map((team) => team.id));

const EAST = new Set(["ATL", "BOS", "BKN", "CHA", "CHI", "CLE", "DET", "IND", "MIA", "MIL", "NYK", "ORL", "PHI", "TOR", "WAS"]);

export function nbaConference(abbr: string | null | undefined): "east" | "west" | "neutral" {
  const value = (abbr ?? "").trim().toUpperCase();
  if (!NBA_ABBRS.has(value)) return "neutral";
  return EAST.has(value) ? "east" : "west";
}

export function isNbaTeamAbbr(abbr: string | null | undefined): boolean {
  return NBA_ABBRS.has((abbr ?? "").trim().toUpperCase());
}

export function isNbaTeamId(id: number | null | undefined): boolean {
  return typeof id === "number" && NBA_IDS.has(id);
}

export function nbaClub(abbr: string | null | undefined): string | null {
  const value = (abbr ?? "").trim().toUpperCase();
  return NBA_ABBRS.has(value) ? value : null;
}

/** A listed game stays only when both clubs are standard NBA teams. */
export function isNbaMatchup(
  homeAbbr?: string | null,
  awayAbbr?: string | null,
  homeId?: number | null,
  awayId?: number | null,
): boolean {
  const homeOk = homeId != null ? isNbaTeamId(homeId) : isNbaTeamAbbr(homeAbbr);
  const awayOk = awayId != null ? isNbaTeamId(awayId) : isNbaTeamAbbr(awayAbbr);
  return homeOk && awayOk && isNbaTeamAbbr(homeAbbr) && isNbaTeamAbbr(awayAbbr);
}

export function isNbaTeamRow(team: { id?: number; abbreviation?: string; abbr?: string } | null | undefined): boolean {
  if (!team) return false;
  if (team.id != null && !isNbaTeamId(team.id)) return false;
  return isNbaTeamAbbr(team.abbreviation ?? team.abbr);
}

/** Keep a player who is on a standard NBA club, or who logged minutes for one. */
export function isNbaDeskPlayer(player: { team?: string | null; values?: { min?: number; gp?: number } }): boolean {
  if (isNbaTeamAbbr(player.team)) return true;
  return false;
}
