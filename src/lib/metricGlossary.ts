export type MetricGlossaryEntry = {
  id: string;
  name: string;
  abbr?: string;
  aliases: string[];
  explanation: string;
  formula?: string;
  sample?: boolean;
};

function entry(
  id: string,
  name: string,
  explanation: string,
  formula?: string,
  abbr?: string,
  aliases: string[] = [],
  sample = false,
): MetricGlossaryEntry {
  return { id, name, abbr, aliases, explanation, formula, sample };
}

const PLAYS = "FGA + 0.44 × FTA + TOV";

export const METRIC_GLOSSARY: MetricGlossaryEntry[] = [
  entry("ts", "Shooting Efficiency", "True shooting credits twos, threes, and free throws in one scoring rate. Higher is better.", "TS% = PTS / (2 × (FGA + 0.44 × FTA))", "TS%", ["true shooting", "shooting efficiency"]),
  entry("rts", "Shooting vs League", "This is the player’s true shooting minus the combined true shooting of the players on this desk. Higher is better. A positive mark means the player scored more efficiently than that baseline.", "rTS% = player TS% − desk TS%\ndesk TS% = total PTS / (2 × (total FGA + 0.44 × total FTA))", "rTS%", ["relative true shooting"]),
  entry("efg", "Shot Making", "Effective field-goal percentage gives a made three extra credit and leaves free throws out. Higher is better.", "eFG% = (FGM + 0.5 × 3PM) / FGA", "eFG%", ["effective field goal", "shot making"]),
  entry("fgPct", "Field Goal Percentage", "Made field goals divided by field-goal attempts. A two and a three count the same. Higher is better.", "FG% = FGM / FGA", "FG%"),
  entry("fg3Pct", "Three-Point Percentage", "Made threes divided by three-point attempts. Higher is better. Short samples move this rate quickly.", "3P% = 3PM / 3PA", "3P%"),
  entry("ftPct", "Free Throw Percentage", "Made free throws divided by free-throw attempts. Higher is better.", "FT% = FTM / FTA", "FT%"),
  entry("tpar", "Three-Point Rate", "The share of a player’s field-goal attempts that are threes. It describes shot diet, not whether those threes fall. Higher means more of the shot mix is threes.", "3PAr = 3PA / FGA", "3PAr", ["3PR", "3PAr", "three-point rate"]),
  entry("ftr", "Free-Throw Rate", "How often a player reaches the line relative to shots from the floor. Higher means more free-throw attempts per field-goal attempt.", "FTr = FTA / FGA", "FTr", ["FTR", "free-throw rate"]),
  entry("tovPct", "Turnover Rate", "The share of a player’s used plays that end in a turnover. Lower is better.", `TOV% = TOV / (${PLAYS})`, "TOV%", ["turnover percentage"]),
  entry("tovEcon", "Turnover Economy", "The share of a player’s used plays that do not end in a turnover. Query Lab and the player card compute it as the complement of Turnover Rate. Higher is better.", `Turnover Economy = 1 − TOV / (${PLAYS})`, "TOV Economy", ["turnover economy", "tov economy"]),
  entry("ballSecurity", "Ball Security", "The six-factor card shows Turnover Economy as a percentage. Higher is better.", `Ball security = (1 − TOV / (${PLAYS})) × 100`, undefined, ["ball security"]),
  entry("astTo", "Assist-to-Turnover Ratio", "Assists divided by turnovers. Higher is better. Read it next to assist volume, because a quiet passer can post a high ratio.", "AST/TOV = AST / TOV", "AST/TOV", ["A/TO", "AST/TO"]),
  entry("pts36", "Scoring per 36", "Points rescaled to 36 minutes. Higher is better. It does not mean the player actually played 36 minutes.", "PTS/36 = (PTS / MIN) × 36", "PTS/36", ["points per 36"]),
  entry("reb36", "Rebounding per 36", "Rebounds rescaled to 36 minutes. Higher is better.", "REB/36 = (REB / MIN) × 36", "REB/36"),
  entry("ast36", "Playmaking per 36", "Assists rescaled to 36 minutes. Higher is better.", "AST/36 = (AST / MIN) × 36", "AST/36"),
  entry("stl36", "Steals per 36", "Steals rescaled to 36 minutes. Higher is better.", "STL/36 = (STL / MIN) × 36", "STL/36"),
  entry("blk36", "Blocks per 36", "Blocks rescaled to 36 minutes. Higher is better.", "BLK/36 = (BLK / MIN) × 36", "BLK/36"),
  entry("stocks36", "Stocks per 36", "Steals plus blocks, rescaled to 36 minutes. Higher is better.", "STL+BLK/36 = ((STL + BLK) / MIN) × 36", "STL+BLK/36"),
  entry("fga36", "Shot Volume", "Field-goal attempts rescaled to 36 minutes. Higher means more shots, not better shooting.", "FGA/36 = (FGA / MIN) × 36", "FGA/36"),
  entry("gp", "Games Played", "Games in the selected sample. A games floor keeps short cameos from leading a rate board.", "GP = games in the selected season and split", "GP"),
  entry("min", "Minutes", "Average minutes per game in the selected sample. Read short-minute rates with care.", "MIN = minutes per game", "MIN"),

  entry("boxOff", "Offensive Rating", "BALLDONTLIE GOAT offensive rating for the player. Higher is better. A dash means GOAT did not return the figure.", "ORTG = BALLDONTLIE GOAT offensive_rating", "ORTG", ["offensive rating"]),
  entry("boxDef", "Defensive Rating", "BALLDONTLIE GOAT defensive rating for the player. Lower is better. A dash means GOAT did not return the figure.", "DRTG = BALLDONTLIE GOAT defensive_rating", "DRTG", ["defensive rating"]),
  entry("boxNet", "Net Rating", "BALLDONTLIE GOAT net rating for the player. Higher is better. A dash means GOAT did not return the figure.", "NET = BALLDONTLIE GOAT net_rating", "NET", ["net rating"]),
  entry("orebPct", "Offensive Rebound Percentage", "BALLDONTLIE GOAT offensive rebound percentage. Higher is better. A dash means GOAT did not return the figure.", "OREB% = BALLDONTLIE GOAT oreb_pct", "OREB%"),
  entry("potAst36", "Potential Assists per 36", "Potential assists from BALLDONTLIE GOAT tracking, scaled to 36 minutes. Higher is better. A dash means GOAT did not return the figure.", "POTAST/36 = (potential_ast / MIN) × 36", "POTAST/36"),
  entry("onBall", "On-Ball Share", "BALLDONTLIE GOAT time-of-possession share. Higher means a larger handling role, not automatically a better one. A dash means GOAT did not return the figure.", "ON-BALL% = BALLDONTLIE GOAT time_of_poss", "ON-BALL%"),
  entry("pa1m", "Potential Assists per Minute", "Potential assists from BALLDONTLIE GOAT tracking, divided by minutes. Higher is better. A dash means GOAT did not return the figure.", "PA/1M = potential_ast / MIN", "PA/1M"),
  entry("creationFreq", "Creation Frequency", "Share of tracked plays that are isolation or pick-and-roll ball-handler actions in BALLDONTLIE GOAT play-type data. A dash means GOAT did not return the figure.", "CREATION FREQ = isolation poss_pct + pick-and-roll ball-handler poss_pct", "CREATION FREQ"),
  entry("spacingFreq", "Spacing Frequency", "Share of tracked plays that are spot-up actions in BALLDONTLIE GOAT play-type data. A dash means GOAT did not return the figure.", "SPACING FREQ = spot-up poss_pct", "SPACING FREQ"),
  entry("transitionFreq", "Transition Frequency", "Share of tracked plays that are transition actions in BALLDONTLIE GOAT play-type data. A dash means GOAT did not return the figure.", "TRANSITION FREQ = transition poss_pct", "TRANSITION FREQ"),
  entry("finishingFreq", "Finishing Frequency", "Share of tracked plays that are cuts or pick-and-roll roll-man actions in BALLDONTLIE GOAT play-type data. A dash means GOAT did not return the figure.", "FINISHING FREQ = cut poss_pct + roll-man poss_pct", "FINISHING FREQ"),
  entry("creationRts", "Creation Relative Shooting", "Creation-play shooting from BALLDONTLIE GOAT minus the desk true-shooting baseline. Higher is better. A dash means GOAT did not return the figure.", "CREATION rTS% = play-type TS% or eFG% − desk TS%", "CREATION rTS%"),
  entry("spacingRts", "Spacing Relative Shooting", "Spot-up shooting from BALLDONTLIE GOAT minus the desk true-shooting baseline. Higher is better. A dash means GOAT did not return the figure.", "SPACING rTS% = spot-up TS% or eFG% − desk TS%", "SPACING rTS%"),
  entry("transitionRts", "Transition Relative Shooting", "Transition shooting from BALLDONTLIE GOAT minus the desk true-shooting baseline. Higher is better. A dash means GOAT did not return the figure.", "TRANSITION rTS% = transition TS% or eFG% − desk TS%", "TRANSITION rTS%"),
  entry("finishingRts", "Finishing Relative Shooting", "Finishing-play shooting from BALLDONTLIE GOAT minus the desk true-shooting baseline. Higher is better. A dash means GOAT did not return the figure.", "FINISHING rTS% = cut or roll-man TS% or eFG% − desk TS%", "FINISHING rTS%"),
  entry("dfga36", "Defended Shots per 36", "Defended field-goal attempts from BALLDONTLIE GOAT shot defense, scaled to 36 minutes. Higher means more contest volume. A dash means GOAT did not return the figure.", "DFGA/36 = (d_fga / MIN) × 36", "DFGA/36"),
  entry("dfgDiff", "Defended Field Goal Difference", "BALLDONTLIE GOAT gap between opponent shooting on the player’s contests and the shooters’ usual mark. Lower is better. A dash means GOAT did not return the figure.", "DFG DIFF = BALLDONTLIE GOAT pct_plusminus", "DFG DIFF"),
  entry("rimDfga36", "Rim Contests per 36", "Defended attempts inside six feet from BALLDONTLIE GOAT, scaled to 36 minutes. A dash means GOAT did not return the figure.", "RIM DFGA/36 = (fga_lt_06 / MIN) × 36", "RIM DFGA/36"),
  entry("rimDiff", "Rim Difference", "BALLDONTLIE GOAT gap in opponent shooting inside six feet versus the shooters’ usual mark. Lower is better. A dash means GOAT did not return the figure.", "RIM DIFF = BALLDONTLIE GOAT plusminus for shots inside six feet", "RIM DIFF"),
  entry("rimPressure", "Rim Pressure", "A 50-centered reading of the BALLDONTLIE GOAT rim difference. A lower rim difference raises this mark. A dash means the rim difference is unavailable.", "Rim pressure = 50 + (RIM DIFF × 100)", undefined),
  entry("drbPct", "Defensive Rebound Percentage", "BALLDONTLIE GOAT defensive rebound percentage. Higher is better. A dash means GOAT did not return the figure.", "DREB% = BALLDONTLIE GOAT dreb_pct", "DREB%"),
  entry("lballs36", "Loose Balls per 36", "Loose-ball recoveries from BALLDONTLIE GOAT hustle data, scaled to 36 minutes. Higher is better. A dash means GOAT did not return the figure.", "LBALLS/36 = (loose_balls_recovered_total / MIN) × 36", "LBALLS/36"),
  entry("defl36", "Deflections per 36", "Deflections from BALLDONTLIE GOAT hustle data, scaled to 36 minutes. Higher is better. A dash means GOAT did not return the figure.", "DEFL/36 = (deflections / MIN) × 36", "DEFL/36"),
  entry("usgPct", "Usage Rate", "BALLDONTLIE GOAT usage percentage. Higher means a larger share of team plays ended by the player while on the floor. A dash means GOAT did not return the figure.", "USG% = BALLDONTLIE GOAT usage_percentage or usg_pct", "USG%", ["usage rate"]),
  entry("astPct", "Assist Percentage", "BALLDONTLIE GOAT assist percentage. Higher means the player assisted a larger share of teammate makes while on the floor. A dash means GOAT did not return the figure.", "AST% = BALLDONTLIE GOAT ast_pct or assist_percentage", "AST%", ["assist percentage"]),

  entry("teamNet", "Net Rating", "Power Rankings are ordered purely by Net Rating, highest first. Higher is better. The live board uses the BALLDONTLIE GOAT team net rating.", "Net Rating = Offense Rating − Defense Rating", "Net", ["net rating"]),
  entry("teamOff", "Offense Rating", "Team offense rating on the Power Rankings board. Higher is better. The live board uses the BALLDONTLIE GOAT team offensive rating.", "ORTG = BALLDONTLIE GOAT team offensive_rating", "ORTG", ["offense rating", "offensive rating"]),
  entry("teamDef", "Defense Rating", "Team defense rating on the Power Rankings board. Lower is better. The live board uses the BALLDONTLIE GOAT team defensive rating.", "DRTG = BALLDONTLIE GOAT team defensive_rating", "DRTG", ["defense rating", "defensive rating"]),
  entry("teamPace", "Pace", "Team pace on the Power Rankings board. Higher means a faster tempo. The live board uses the BALLDONTLIE GOAT pace figure.", "Pace = BALLDONTLIE GOAT team pace", "Pace"),
  entry("teamEfg", "Shot Making", "Team shot-making figure on the Power Rankings board. Higher is better. Computed from BALLDONTLIE GOAT team makes and attempts.", "eFG% = (FGM + 0.5 × 3PM) / FGA", "eFG%", ["shot making"]),
  entry("teamTov", "Turnover Rate", "Team turnover figure on the Power Rankings board. Lower is better. Computed from BALLDONTLIE GOAT team totals.", "TOV% = TOV / (FGA + 0.44 × FTA + TOV)", "TOV%"),
  entry("teamOreb", "Offensive Glass", "Team offensive-rebound figure. Higher is better. Uses the BALLDONTLIE GOAT offensive-rebound percentage when it is returned.", "OREB% = BALLDONTLIE GOAT team oreb_pct", "OREB", ["offensive glass"]),
  entry("teamFtr", "Free-Throw Rate", "Team free-throw figure on the Power Rankings board. Computed from BALLDONTLIE GOAT team totals.", "FTr = FTA / FGA", "FTr"),
  entry("teamRim", "Rim Field Goal Percentage", "Team rim shooting figure. Higher is better. Shown only when BALLDONTLIE GOAT returns a rim or restricted-area percentage.", "Rim FG% = BALLDONTLIE GOAT rim or restricted-area FG%", "Rim FG%"),
  entry("teamGlass", "Defensive Glass", "Team defensive-rebound figure. Higher is better. Uses the BALLDONTLIE GOAT defensive-rebound percentage when it is returned.", "DREB% = BALLDONTLIE GOAT team dreb_pct", "Glass", ["defensive glass"]),
  entry("teamDtov", "dTOV influence", "How much a club raises or lowers its opponents' turnover rate relative to league average for the selected season. A positive mark means the defense forced more turnovers than the league average. The live Teams board computes opponent turnover rate from BALLDONTLIE GOAT opponent totals. Sample mode leaves the figure blank.", "dTOV = Opponent TOV% − League Avg TOV%", "dTOV", ["dTOV influence", "defensive turnover influence"]),
  entry("teamRecord", "Record", "Win-loss record from BALLDONTLIE GOAT standings.", "Record = GOAT wins − GOAT losses", "W-L"),

  entry("lineupPoss", "Possessions", "Possessions in the selected lineup window. More possessions make the rates steadier. Summed from BALLDONTLIE GOAT lineup rows.", "POSS = sum of GOAT lineup possessions", "POSS"),
  entry("lineupMin", "Lineup Minutes", "Minutes for the selected lineup, summed from BALLDONTLIE GOAT shared on-court minutes.", "MIN = sum of GOAT lineup minutes", "MIN"),
  entry("lineupSample", "Sample", "The Sample column on Top Lineups is the total minutes that lineup shared on the floor. It is a number, not a badge. A larger minute total means the shared sample is steadier.", "Sample = sum of shared on-court minutes for that lineup", "Sample", ["shared lineup minutes", "shared minutes"]),
  entry("lineupNet", "Lineup Net Rating", "Possession-weighted BALLDONTLIE GOAT lineup net rating. Higher is better.", "NET RTG = OFF RTG − DEF RTG", "NET RTG"),
  entry("lineupOff", "Lineup Offensive Rating", "Possession-weighted BALLDONTLIE GOAT lineup offensive rating. Higher is better.", "OFF RTG = BALLDONTLIE GOAT lineup off_rating", "OFF RTG"),
  entry("lineupDef", "Lineup Defensive Rating", "Possession-weighted BALLDONTLIE GOAT lineup defensive rating. Lower is better.", "DEF RTG = BALLDONTLIE GOAT lineup def_rating", "DEF RTG"),
  entry("lineupPace", "Lineup Pace", "Possession-weighted BALLDONTLIE GOAT lineup pace. Higher means a faster tempo.", "PACE = BALLDONTLIE GOAT lineup pace", "PACE"),
  entry("lineupTs", "Lineup True Shooting", "Possession-weighted BALLDONTLIE GOAT lineup true shooting. Higher is better.", "TS% = BALLDONTLIE GOAT lineup ts_pct", "TS%"),
  entry("lineupEfg", "Lineup Shot Making", "Possession-weighted BALLDONTLIE GOAT lineup effective field-goal percentage. Higher is better.", "eFG% = BALLDONTLIE GOAT lineup efg_pct", "eFG%"),
  entry("lineupSwing", "Lineup Net Swing", "How far the combination’s net rating sits from the club’s overall net rating in the same window. Higher is better.", "NET SWING = combination NET RTG − club NET RTG", "NET SWING"),
  entry("lineupOefg", "Offensive Effective Field Goal Percentage", "Possession-weighted BALLDONTLIE GOAT lineup effective field-goal percentage. Higher is better.", "OFF eFG% = BALLDONTLIE GOAT lineup efg_pct", "OFF eFG%"),
  entry("lineupOtov", "Offensive Turnover Percentage", "Possession-weighted BALLDONTLIE GOAT lineup turnover percentage. Lower is better.", "OFF TOV% = BALLDONTLIE GOAT lineup tm_tov_pct", "OFF TOV%"),
  entry("lineupOoreb", "Offensive Rebound Percentage", "Possession-weighted BALLDONTLIE GOAT lineup offensive rebound percentage. Higher is better.", "OFF OREB% = BALLDONTLIE GOAT lineup oreb_pct", "OFF OREB%"),
  entry("lineupDoreb", "Defensive Rebound Percentage", "Possession-weighted BALLDONTLIE GOAT lineup defensive rebound percentage. Higher is better.", "DEF DREB% = BALLDONTLIE GOAT lineup dreb_pct", "DEF DREB%"),
  entry("lineupOftr", "Offensive Free-Throw Rate", "Free-throw attempts divided by field-goal attempts while this lineup is on the floor. Higher means the offense reached the line more often. Computed from BALLDONTLIE plays after the on-court five is rebuilt.", "OFF FTR = FTA / FGA", "OFF FTR"),
  entry("lineupDefg", "Defensive Effective Field Goal Percentage", "Opponent effective field-goal percentage while this lineup is on the floor. Lower is better. Computed from BALLDONTLIE plays.", "DEF eFG% = (opp FGM + 0.5 × opp 3PM) / opp FGA", "DEF eFG%"),
  entry("lineupDtov", "Defensive Turnover Percentage", "Opponent turnover percentage while this lineup is on the floor. Higher means the defense forced more turnovers. Computed from BALLDONTLIE plays.", "DEF TOV% = opp TOV / (opp FGA + 0.44 × opp FTA + opp TOV)", "DEF TOV%"),
  entry("lineupDftr", "Defensive Free-Throw Rate", "Opponent free-throw attempts divided by opponent field-goal attempts. Lower is better. Computed from BALLDONTLIE plays.", "DEF FTR = opp FTA / opp FGA", "DEF FTR"),
  entry("lineupPassTov", "Bad-Pass Turnover Rate", "Bad-pass turnovers divided by used plays. Lower is better. Printed only when play text labels bad-pass turnovers.", "PASSTOV% = bad-pass TOV / (FGA + 0.44 × FTA + TOV)", "PASSTOV%"),
  entry("lineupSTov", "Live-Ball Turnover Rate", "Live-ball turnovers, including steals, lost balls, and bad passes, divided by used plays. Lower is better. Printed only when play text separates live-ball turnovers from dead-ball turnovers.", "sTOV% = live-ball TOV / (FGA + 0.44 × FTA + TOV)", "sTOV%"),
  entry("lineupOfd", "Offensive Fouls Drawn", "Offensive fouls drawn per 100 opponent possessions. Higher means the defense drew more charges, illegal screens, or other offensive fouls. Printed only when play text labels those fouls.", "Offensive Fouls Drawn = 100 × offensive fouls drawn / opponent possessions", "OFD"),
  entry("lineupOwnMiss", "Own-Miss Rebound Share", "Share of this lineup’s offensive rebounds that recovered the shooter’s own miss. Printed only when a miss and the next rebound can be paired from play text.", "OwnMiss% = own-miss offensive rebounds / offensive rebounds with a known shooter", "OwnMiss%"),
  entry("lineupTeamMiss", "Teammate-Miss Rebound Share", "Share of this lineup’s offensive rebounds that recovered a teammate’s miss. Printed only when a miss and the next rebound can be paired from play text.", "TeamMiss% = teammate-miss offensive rebounds / offensive rebounds with a known shooter", "TeamMiss%"),
  entry("lineupLeverage", "Possession Filter", "All possessions keeps every parsed stint. Exclude garbage time drops fourth-quarter or overtime stretches with a margin of 25 or more, or a margin of 20 or more with 6:00 or less left. Clutch / high-leverage keeps fourth-quarter or overtime stretches with 5:00 or less left and a margin of 5 or fewer.", "Garbage and clutch tags use play period, clock, and score margin.", "Possessions"),
  entry("lineupLuck", "Shooting-Luck Adjustment", "The slider pulls opponent three-point makes toward a 36.2% baseline and opponent free-throw makes toward a 78.0% baseline. At 0 the live rates are unchanged. At 100 those opponent makes are fully replaced by the baselines, and defensive rating moves with the adjusted points.", "Adjusted makes = actual makes × (1 − slider) + attempts × baseline × slider", "Luck"),
  entry("lineupOts", "Offensive True Shooting On/Off", "Club true shooting with the player on the floor, minus club true shooting with the player off the floor. A positive gap means the offense scored more efficiently with that player on.", "oTS gap = on TS% − off TS%", "oTS"),
  entry("lineupOtovGap", "Offensive Turnover On/Off", "Club turnover percentage with the player on the floor, minus the mark with the player off. A negative gap means the offense turned it over less with that player on.", "oTOV gap = on TOV% − off TOV%", "oTOV"),
  entry("lineupOrebGap", "Offensive Rebound On/Off", "Club offensive rebound percentage with the player on the floor, minus the mark with the player off. A positive gap means the club recovered more of its misses with that player on.", "oREB gap = on OREB% − off OREB%", "oREB"),
  entry("lineupDts", "Defensive True Shooting On/Off", "Opponent true shooting with the player on the floor, minus opponent true shooting with the player off. A negative gap means opponents scored less efficiently with that player on. Blank when opponent shot counts are not available.", "dTS gap = on opponent TS% − off opponent TS%", "dTS"),
  entry("lineupDtovGap", "Defensive Turnover On/Off", "Opponent turnover percentage with the player on the floor, minus the mark with the player off. A positive gap means the defense forced more turnovers with that player on. Blank when opponent turnovers cannot be tied to the on-court five.", "dTOV gap = on opponent TOV% − off opponent TOV%", "dTOV"),
  entry("lineupDrebGap", "Defensive Rebound On/Off", "Club defensive rebound percentage with the player on the floor, minus the mark with the player off. A positive gap means the club finished more defensive possessions with that player on.", "dREB gap = on DREB% − off DREB%", "dREB"),
  entry("lineupRapm", "Ridge RAPM", "NBA Lineup Data computes ridge RAPM from live BALLDONTLIE stints. Each stint’s scoring margin is shared across the players on the floor, and ridge regression keeps small samples from swinging. When both fives are known, opponents are included. Higher is better. Sample mode does not invent a RAPM table.", "RAPM solves (X′WX + λI)β = X′Wy with λ = 3000", "RAPM"),
  entry("lineupTime", "Time Share", "Share of the selected group’s possessions that also included this teammate. Higher means they shared the floor more often.", "% of Time = shared possessions / selected-group possessions × 100", "% of Time"),
  entry("lineupSupport", "Teammate Support", "Net rating of the possessions a teammate shared with the selected group. Higher is better.", "Teammate Support = NET RTG of the shared possessions", "Support"),
  entry("on-off", "On/Offs", "On/Offs compare the club’s net, offense, and defense rating with one player on the floor and off it, using BALLDONTLIE GOAT lineup rows. A higher with-player net rating means the club looked better with that player on the floor.", "On/Offs use GOAT lineup ratings: OFF RTG, DEF RTG, and NET RTG = OFF RTG − DEF RTG.", "On/Offs", ["on/offs", "on/off"]),
  entry("onOff", "On/Off", "On/off compares team results while a player or group is on the floor with results while that player sits. NBA Lineup Data shows On/Offs from BALLDONTLIE GOAT lineup rows.", "On/off uses the same GOAT lineup ratings on the rows that match the on-floor and off-floor filters.", "On/Off", ["on/off"]),
];

const BY_ID = new Map(METRIC_GLOSSARY.map((item) => [item.id, item]));

export function metricEntry(id: string): MetricGlossaryEntry | undefined {
  return BY_ID.get(id === "wowy" ? "on-off" : id);
}

export const LINEUP_METRIC_IDS: Record<string, string> = {
  poss: "lineupPoss",
  min: "lineupMin",
  net: "lineupNet",
  off: "lineupOff",
  def: "lineupDef",
  pace: "lineupPace",
  ts: "lineupTs",
  efg: "lineupEfg",
  netSwing: "lineupSwing",
  oEfg: "lineupOefg",
  oTov: "lineupOtov",
  oOreb: "lineupOoreb",
  dOreb: "lineupDoreb",
  oFtr: "lineupOftr",
  dEfg: "lineupDefg",
  dTov: "lineupDtov",
  dFtr: "lineupDftr",
  passTov: "lineupPassTov",
  sTov: "lineupSTov",
  ofd: "lineupOfd",
  ownMiss: "lineupOwnMiss",
  teamMiss: "lineupTeamMiss",
};

export const TEAM_METRIC_IDS: Record<string, string> = {
  net: "teamNet",
  off: "teamOff",
  def: "teamDef",
  pace: "teamPace",
  efg: "teamEfg",
  tov: "teamTov",
  oreb: "teamOreb",
  ftr: "teamFtr",
  rim: "teamRim",
  glass: "teamGlass",
  dtov: "teamDtov",
  wins: "teamRecord",
};

export const REQUIRED_DESK_METRIC_IDS = [
  "ts", "rts", "efg", "fgPct", "fg3Pct", "ftPct", "tpar", "ftr", "tovPct", "tovEcon", "astTo",
  "pts36", "reb36", "ast36", "stl36", "blk36", "stocks36", "fga36",
  "boxOff", "boxDef", "boxNet", "orebPct", "drbPct", "usgPct", "astPct",
  "potAst36", "onBall", "pa1m",
  "creationFreq", "spacingFreq", "transitionFreq", "finishingFreq",
  "creationRts", "spacingRts", "transitionRts", "finishingRts",
  "dfga36", "dfgDiff", "rimDfga36", "rimDiff", "lballs36", "defl36",
  "teamNet", "teamOff", "teamDef", "teamPace", "teamEfg", "teamTov", "teamOreb", "teamFtr", "teamRim", "teamGlass", "teamDtov",
  "lineupPoss", "lineupMin", "lineupNet", "lineupOff", "lineupDef", "lineupPace", "lineupTs", "lineupEfg", "lineupSwing",
  "lineupOefg", "lineupOtov", "lineupOoreb", "lineupDoreb",
  "lineupOftr", "lineupDefg", "lineupDtov", "lineupDftr",
  "lineupPassTov", "lineupSTov", "lineupOfd", "lineupOwnMiss", "lineupTeamMiss",
  "lineupLeverage", "lineupLuck",
  "lineupOts", "lineupOtovGap", "lineupOrebGap", "lineupDts", "lineupDtovGap", "lineupDrebGap",
  "lineupRapm",
  "lineupTime", "lineupSupport", "lineupSample", "teamRecord", "gp", "min", "rimPressure",
  "on-off", "onOff", "ballSecurity",
] as const;
