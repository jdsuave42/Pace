/** Documented BALLDONTLIE NBA play fields, plus conservative text classifiers. */

export const NBA_PLAYS_FIRST_SEASON = 2025;
export const LEAGUE_THREE = 0.362;
export const LEAGUE_FT = 0.78;
export const RAPM_LAMBDA = 3000;

export type GoatPlay = {
  game_id?: number;
  order?: number;
  type?: string;
  text?: string;
  home_score?: number;
  away_score?: number;
  period?: number;
  period_display?: string;
  clock?: string | null;
  scoring_play?: boolean;
  shooting_play?: boolean;
  score_value?: number | null;
  team?: { id?: number; abbreviation?: string } | null;
  participants?: number[];
};

export type GoatGameLineup = {
  game_id?: number;
  starter?: boolean;
  player?: { id?: number; first_name?: string; last_name?: string; team_id?: number };
  team?: { id?: number; abbreviation?: string };
  team_id?: number;
};

export type PlayCoverage = {
  plays: number;
  substitutions: number;
  substitutionsParsed: number;
  shots: number;
  makes: number;
  misses: number;
  threes: number;
  freeThrows: number;
  turnovers: number;
  badPassTurnovers: number;
  liveBallTurnovers: number;
  typedTurnovers: number;
  rebounds: number;
  offensiveFouls: number;
  linkedMissRebounds: number;
};

export type SideBox = {
  pts: number;
  fgm: number;
  fga: number;
  fg3m: number;
  fg3a: number;
  ftm: number;
  fta: number;
  tov: number;
  oreb: number;
  dreb: number;
  passTov: number;
  liveTov: number;
  offFoulsDrawn: number;
  ownMissReb: number;
  teamMissReb: number;
};

export function emptyBox(): SideBox {
  return {
    pts: 0, fgm: 0, fga: 0, fg3m: 0, fg3a: 0, ftm: 0, fta: 0, tov: 0, oreb: 0, dreb: 0,
    passTov: 0, liveTov: 0, offFoulsDrawn: 0, ownMissReb: 0, teamMissReb: 0,
  };
}

export function emptyCoverage(): PlayCoverage {
  return {
    plays: 0, substitutions: 0, substitutionsParsed: 0, shots: 0, makes: 0, misses: 0, threes: 0,
    freeThrows: 0, turnovers: 0, badPassTurnovers: 0, liveBallTurnovers: 0, typedTurnovers: 0,
    rebounds: 0, offensiveFouls: 0, linkedMissRebounds: 0,
  };
}

export function addCoverage(into: PlayCoverage, extra: PlayCoverage): PlayCoverage {
  const next = { ...into };
  for (const key of Object.keys(next) as Array<keyof PlayCoverage>) next[key] += extra[key];
  return next;
}

export function normalizeName(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

export function clockSeconds(clock: string | null | undefined): number | null {
  if (clock == null) return null;
  const raw = String(clock).trim();
  if (!raw) return null;
  const stamped = /^(\d+):(\d+(?:\.\d+)?)$/.exec(raw);
  if (stamped) return Number(stamped[1]) * 60 + Number(stamped[2]);
  const seconds = Number(raw);
  return Number.isFinite(seconds) ? seconds : null;
}

export function scoreMargin(play: GoatPlay): number | null {
  if (!Number.isFinite(play.home_score) || !Number.isFinite(play.away_score)) return null;
  return Math.abs(Number(play.home_score) - Number(play.away_score));
}

/** Fourth quarter or overtime, margin of 25+, or margin of 20+ with 6:00 or less left. */
export function isGarbagePlay(play: GoatPlay): boolean {
  const period = Number(play.period);
  const margin = scoreMargin(play);
  const clock = clockSeconds(play.clock);
  if (!Number.isInteger(period) || period < 4 || margin == null) return false;
  if (margin >= 25) return true;
  return margin >= 20 && clock != null && clock <= 360;
}

/** Fourth quarter or overtime, 5:00 or less left, margin of 5 or fewer. */
export function isClutchPlay(play: GoatPlay): boolean {
  const period = Number(play.period);
  const margin = scoreMargin(play);
  const clock = clockSeconds(play.clock);
  if (!Number.isInteger(period) || period < 4 || margin == null || clock == null) return false;
  return clock <= 300 && margin <= 5;
}

function blob(play: GoatPlay): string {
  return `${play.type ?? ""} ${play.text ?? ""}`.toLowerCase();
}

export function isSubstitutionPlay(play: GoatPlay): boolean {
  const text = blob(play);
  return /substitution|\bsub\b/.test(play.type ?? "") || /enters the game for|\bsub:/.test(text);
}

export function parseSubstitution(play: GoatPlay): { incoming: string; outgoing: string } | null {
  const text = (play.text ?? "").trim();
  const enters = /^(.+?)\s+enters the game for\s+(.+?)\.?$/i.exec(text);
  if (enters) return { incoming: enters[1].trim(), outgoing: enters[2].trim() };
  const sub = /^sub:\s*(.+?)\s+for\s+(.+?)\.?$/i.exec(text);
  if (sub) return { incoming: sub[1].trim(), outgoing: sub[2].trim() };
  return null;
}

export function isFreeThrow(play: GoatPlay): boolean {
  return /free throw/.test(blob(play));
}

export function isThree(play: GoatPlay): boolean {
  if (play.score_value === 3) return true;
  return /three point|3-pt|3pt|\bthree\b/.test(blob(play));
}

export function isMake(play: GoatPlay): boolean {
  if (play.scoring_play) return true;
  if ((play.score_value ?? 0) > 0) return true;
  return /\bmakes\b|\bmade\b/.test(blob(play));
}

export function isMiss(play: GoatPlay): boolean {
  if (isMake(play)) return false;
  if (/\bmiss(?:es|ed)?\b/.test(blob(play))) return true;
  return Boolean(play.shooting_play) && !play.scoring_play;
}

export function isShotAttempt(play: GoatPlay): boolean {
  if (isFreeThrow(play)) return false;
  if (play.shooting_play) return true;
  return /\bmakes\b|\bmiss(?:es|ed)?\b/.test(blob(play)) && /shot|layup|dunk|jumper|tip/.test(blob(play));
}

export function isTurnover(play: GoatPlay): boolean {
  return /turnover/.test(blob(play));
}

export function isBadPassTurnover(play: GoatPlay): boolean {
  return isTurnover(play) && /bad pass/.test(blob(play));
}

export function isLiveBallTurnover(play: GoatPlay): boolean {
  if (!isTurnover(play)) return false;
  const text = blob(play);
  if (/offensive foul|traveling|shot clock|out of bounds|backcourt|discontinue|double dribble|3 second|5 second|8 second|kicked ball/.test(text) && !/steal|lost ball|bad pass/.test(text)) {
    return false;
  }
  return /steal|lost ball|bad pass|stolen/.test(text);
}

export function turnoverHasSubtype(play: GoatPlay): boolean {
  if (!isTurnover(play)) return false;
  return /bad pass|steal|lost ball|offensive foul|traveling|shot clock|out of bounds|backcourt|discontinue|double dribble|3 second|5 second|8 second|kicked ball|palming/.test(blob(play));
}

export function isRebound(play: GoatPlay): boolean {
  return /rebound/.test(blob(play));
}

export function isOffensiveRebound(play: GoatPlay): boolean {
  return /offensive rebound/.test(blob(play));
}

export function isDefensiveRebound(play: GoatPlay): boolean {
  return /defensive rebound/.test(blob(play));
}

export function isOffensiveFoul(play: GoatPlay): boolean {
  return /offensive foul|offensive charge|\bcharge\b|illegal screen/.test(blob(play));
}

export function leadingName(text: string | undefined): string {
  const raw = (text ?? "").trim();
  const cut = raw.split(/\s+(?:makes|misses|missed|turnover|offensive|defensive|free|bad|lost|enters)\b/i)[0] ?? "";
  return cut.replace(/[.:]+$/, "").trim();
}

export function coverageOf(plays: GoatPlay[]): PlayCoverage {
  const coverage = emptyCoverage();
  coverage.plays = plays.length;
  for (const play of plays) {
    if (isSubstitutionPlay(play)) {
      coverage.substitutions += 1;
      if (parseSubstitution(play)) coverage.substitutionsParsed += 1;
    }
    if (isFreeThrow(play)) coverage.freeThrows += 1;
    else if (isShotAttempt(play)) {
      coverage.shots += 1;
      if (isMake(play)) coverage.makes += 1;
      if (isMiss(play)) coverage.misses += 1;
      if (isThree(play)) coverage.threes += 1;
    }
    if (isTurnover(play)) {
      coverage.turnovers += 1;
      if (turnoverHasSubtype(play)) coverage.typedTurnovers += 1;
      if (isBadPassTurnover(play)) coverage.badPassTurnovers += 1;
      if (isLiveBallTurnover(play)) coverage.liveBallTurnovers += 1;
    }
    if (isRebound(play)) coverage.rebounds += 1;
    if (isOffensiveFoul(play)) coverage.offensiveFouls += 1;
  }
  return coverage;
}

export function shotsAreComplete(coverage: PlayCoverage): boolean {
  return coverage.shots > 0 && coverage.makes > 0 && coverage.misses > 0 && coverage.freeThrows > 0;
}

export function turnoversAreComplete(coverage: PlayCoverage): boolean {
  return coverage.turnovers > 0;
}

export function reboundsAreComplete(coverage: PlayCoverage): boolean {
  return coverage.rebounds > 0;
}

export function passTurnoversAreExposed(coverage: PlayCoverage): boolean {
  return coverage.turnovers > 0 && coverage.typedTurnovers > 0 && coverage.badPassTurnovers + (coverage.typedTurnovers - coverage.badPassTurnovers) > 0 && coverage.typedTurnovers === coverage.turnovers;
}

export function liveTurnoversAreExposed(coverage: PlayCoverage): boolean {
  return coverage.turnovers > 0 && coverage.typedTurnovers === coverage.turnovers;
}

export function offensiveFoulsAreExposed(coverage: PlayCoverage): boolean {
  return coverage.offensiveFouls > 0;
}

export function missSplitIsExposed(coverage: PlayCoverage): boolean {
  return coverage.linkedMissRebounds > 0 && coverage.misses > 0 && coverage.rebounds > 0;
}

export function possessionsOf(box: SideBox): number {
  return box.fga - box.oreb + box.tov + 0.44 * box.fta;
}

export function rate(numer: number, denom: number): number {
  return denom > 0 ? (numer / denom) * 100 : Number.NaN;
}
