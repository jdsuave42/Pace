export type Sport = "nba" | "mlb";
export type MlbRole = "hitters" | "pitchers";

export type MetricDef = {
  key: string;
  label: string;
  digits: number;
  kind: "num" | "pct" | "avg";
  higherBetter: boolean;
  glossaryId?: string;
  sample?: boolean;
  signed?: boolean;
};

export type NbaRaw = {
  id: string;
  name: string;
  team: string;
  teamName: string;
  pos: string;
  gp: number;
  min: number;
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  oreb: number;
  dreb: number;
  fgm: number;
  fga: number;
  fg3m: number;
  fg3a: number;
  ftm: number;
  fta: number;
  pf: number;
};

export type PlayerRow = {
  id: string;
  name: string;
  team: string;
  teamName: string;
  pos: string;
  values: Record<string, number>;
  percentiles: Record<string, number>;
  positionalPercentiles?: Record<string, number>;
  appeared?: boolean;
  seasons?: number[];
  season?: number;
  split?: "rs" | "ps";
};

export type AnalyticsPayload = {
  sport: Sport;
  role?: MlbRole;
  mode: "sample" | "live" | "lahman";
  modeLabel: string;
  note: string;
  seasonLabel: string;
  season?: number;
  split?: "rs" | "ps";
  metrics: MetricDef[];
  rateMetrics: MetricDef[];
  queryMetrics: MetricDef[];
  profileMetrics?: MetricDef[];
  players: PlayerRow[];
  league: Record<string, number>;
  updatedAt?: string;
  careerWarming?: boolean;
  deskSeason?: number;
  splitsStatus?: "ready" | "warming" | "unavailable";
};

export type NbaTeam = {
  id?: number;
  abbr: string;
  city: string;
  name: string;
  fullName: string;
  conference: string;
};

export type NbaGame = {
  id: string;
  date: string;
  status: string;
  period: number;
  time: string;
  homeAbbr: string;
  homeName: string;
  homeScore: number;
  awayAbbr: string;
  awayName: string;
  awayScore: number;
};

export type StatusPayload = {
  nbaMode: "sample" | "live";
  nbaLabel: string;
  keyConfigured: boolean;
  seasonAverages: "unavailable" | "live" | "unchecked";
  mlbSeason: number;
  cache: { gamesTtlSec: number; directoryTtlSec: number; maxUpstreamPerMin: number };
  updatedAt?: string;
};
