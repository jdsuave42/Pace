import sample from "@/data/nba-sample.json";
import { NBA_DESK_SEASON } from "./season";
import type { SeasonSplit } from "./season";
import type { NbaRaw } from "./types";

const START_SEASON: Record<string, number> = {
  "LeBron James": 2012,
  "Stephen Curry": 2012,
  "Kevin Durant": 2012,
  "James Harden": 2012,
  "Chris Paul": 2012,
  "Nikola Jokic": 2015,
  "Joel Embiid": 2015,
  "Giannis Antetokounmpo": 2014,
  "Damian Lillard": 2013,
  "Kyrie Irving": 2013,
  "Draymond Green": 2013,
  "Jimmy Butler": 2013,
  "Nikola Vucevic": 2013,
  "Victor Wembanyama": 2023,
  "Chet Holmgren": 2023,
  "Scoot Henderson": 2023,
  "Brandon Miller": 2023,
  "Jaime Jaquez Jr.": 2023,
  "Stephon Castle": 2024,
  "Alex Sarr": 2024,
  "Zaccharie Risacher": 2024,
  "Reed Sheppard": 2024,
  "Donovan Clingan": 2024,
};

const PLAYOFF_TEAMS: Record<number, string[]> = {
  2019: ["MIL", "TOR", "BOS", "MIA", "IND", "PHI", "BKN", "ORL", "LAL", "LAC", "DEN", "HOU", "OKC", "UTA", "DAL", "POR"],
  2018: ["MIL", "TOR", "PHI", "BOS", "IND", "BKN", "DET", "ORL", "GSW", "DEN", "POR", "HOU", "UTA", "OKC", "SAS", "LAC"],
  2017: ["TOR", "BOS", "PHI", "CLE", "IND", "MIA", "MIL", "WAS", "HOU", "GSW", "POR", "OKC", "UTA", "NOP", "SAS", "MIN"],
  2016: ["BOS", "CLE", "TOR", "WAS", "ATL", "MIL", "IND", "CHI", "GSW", "SAS", "HOU", "LAC", "UTA", "OKC", "MEM", "POR"],
  2015: ["CLE", "TOR", "MIA", "ATL", "BOS", "CHA", "IND", "DET", "GSW", "SAS", "OKC", "LAC", "POR", "DAL", "MEM", "HOU"],
  2014: ["ATL", "CLE", "CHI", "TOR", "WAS", "MIL", "BOS", "BKN", "GSW", "HOU", "LAC", "POR", "MEM", "SAS", "DAL", "NOP"],
  2013: ["IND", "MIA", "TOR", "CHI", "WAS", "BKN", "ATL", "CHA", "SAS", "OKC", "LAC", "HOU", "POR", "GSW", "DAL", "MEM"],
  2012: ["MIA", "NYK", "IND", "BKN", "CHI", "ATL", "BOS", "MIL", "OKC", "SAS", "DEN", "LAC", "MEM", "GSW", "HOU", "LAL"],
  2025: ["OKC", "DEN", "MIN", "LAL", "GSW", "HOU", "LAC", "MEM", "CLE", "BOS", "NYK", "IND", "MIL", "DET", "ORL", "MIA"],
  2024: ["OKC", "DEN", "MIN", "DAL", "LAC", "PHX", "NOP", "SAC", "BOS", "NYK", "MIL", "CLE", "IND", "ORL", "MIA", "PHI"],
  2023: ["OKC", "DEN", "MIN", "DAL", "LAC", "PHX", "NOP", "SAC", "BOS", "NYK", "MIL", "CLE", "IND", "ORL", "MIA", "PHI"],
  2022: ["DEN", "MEM", "SAC", "PHX", "LAC", "GSW", "LAL", "MIN", "MIL", "BOS", "PHI", "CLE", "NYK", "BKN", "MIA", "ATL"],
  2021: ["PHX", "MEM", "GSW", "DAL", "UTA", "DEN", "MIN", "NOP", "MIA", "BOS", "MIL", "PHI", "TOR", "CHI", "BKN", "ATL"],
  2020: ["UTA", "PHX", "DEN", "LAC", "DAL", "POR", "LAL", "MEM", "PHI", "BKN", "MIL", "NYK", "ATL", "MIA", "BOS", "WAS"],
};

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i += 1) value = (value * 33 + text.charCodeAt(i)) >>> 0;
  return value;
}

function startSeason(player: NbaRaw): number {
  if (START_SEASON[player.name]) return START_SEASON[player.name];
  const bucket = hash(player.id) % 5;
  return NBA_DESK_SEASON - (2 + bucket);
}

export function sampleCareerSeasons(player: NbaRaw): number[] {
  const start = Math.min(startSeason(player), NBA_DESK_SEASON);
  const seasons: number[] = [];
  for (let season = start; season <= NBA_DESK_SEASON; season += 1) seasons.push(season);
  return seasons;
}

export function sampleTeamMadePlayoffs(team: string, season: number): boolean {
  return (PLAYOFF_TEAMS[season] ?? []).includes(team);
}

function playoffTeams(season: number): string[] {
  return PLAYOFF_TEAMS[season] ?? [];
}

export function sampleAppeared(player: NbaRaw, season: number, split: SeasonSplit): boolean {
  if (!sampleCareerSeasons(player).includes(season)) return false;
  if (split === "rs") return true;
  return playoffTeams(season).includes(player.team);
}

function scaleLine(player: NbaRaw, season: number, split: SeasonSplit): NbaRaw {
  const age = NBA_DESK_SEASON - season;
  const drift = 1 - age * 0.035 + ((hash(`${player.id}:${season}`) % 9) - 4) * 0.012;
  const post = split === "ps" ? 1.04 + ((hash(`${player.id}:ps:${season}`) % 5) - 2) * 0.015 : 1;
  const factor = Math.max(0.74, drift * post);
  const minutes = split === "ps" ? Math.min(42, player.min + 2.4) : Math.max(18, player.min - age * 0.4);
  return {
    ...player,
    gp: split === "ps" ? 6 + (hash(`${player.id}:gp:${season}`) % 12) : player.gp,
    min: Math.round(minutes * 10) / 10,
    pts: round1(player.pts * factor),
    reb: round1(player.reb * factor),
    ast: round1(player.ast * factor),
    stl: round1(player.stl * factor),
    blk: round1(player.blk * factor),
    tov: round1(player.tov * (2 - factor)),
    oreb: round1(player.oreb * factor),
    dreb: round1(player.dreb * factor),
    fgm: round1(player.fgm * factor),
    fga: round1(player.fga * factor),
    fg3m: round1(player.fg3m * factor),
    fg3a: round1(player.fg3a * factor),
    ftm: round1(player.ftm * factor),
    fta: round1(player.fta * factor),
    pf: player.pf,
  };
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function sampleDeskPlayers(): NbaRaw[] {
  return sample.players as NbaRaw[];
}

export function sampleSplitPlayers(season: number, split: SeasonSplit): NbaRaw[] {
  return sampleDeskPlayers()
    .filter((player) => sampleAppeared(player, season, split))
    .map((player) => scaleLine(player, season, split));
}

export function samplePlayerById(id: string): NbaRaw | undefined {
  return sampleDeskPlayers().find((player) => player.id === id);
}
