import { BRAND } from "@/lib/brand";
import { WOBA_WEIGHTS } from "@/lib/metrics";

export default function MethodologyPage() {
  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Notes from the desk</p>
          <h1>Formulas</h1>
          <p>Every rate on {BRAND.name} is computed from counting totals with the formulas below.</p>
        </div>
      </div>
      <section className="card prose">
        <h2>NBA</h2>
        <p>TS% = PTS / (2 × (FGA + 0.44 × FTA)). eFG% = (FGM + 0.5 × 3PM) / FGA. rTS% = player TS% minus the board’s combined TS%. AST/TO = AST / TOV. Per-36 rates scale a per-game stat by 36 / minutes. 3PR = 3PA / FGA. FTR = FTA / FGA. TOV% = TOV / (FGA + 0.44 × FTA + TOV). Turnover Economy = 1 − TOV / (FGA + 0.44 × FTA + TOV). STL+BLK/36 scales steals plus blocks to 36 minutes.</p>
        <p>FGA/36 scales field-goal attempts to 36 minutes. League and positional percentiles rank each scored rate from 0 to 99. A higher percentile is better, including for TOV%, sTOV%, PASSTOV%, FOUL%, DFG DIFF, and RIM DIFF, where the raw rate is inverted. Percentile bars and badges use red below the 33rd percentile, yellow from the 33rd through the 66th, and green at the 67th or higher.</p>
        <p>Box impact, lineup swings, channel splits, play-type frequencies, contesting rates, and other tracking figures on the NBA player card come from the Sample Tracking & Impact Dataset. They are original Pace & Pitch illustrations so the scouting card can be read before official tracking feeds are available. They are labeled Sample and are not official league tracking, lineup, or play-by-play statistics. Computed box rates stay unmarked.</p>
        <h2>MLB hitters</h2>
        <p>The MLB desk is locked and coming soon. These formulas stay here so the baseball pages can reopen without rewriting the rate definitions.</p>
        <p>AVG = H / AB. OBP = (H + BB + HBP) / (AB + BB + HBP + SF). SLG = total bases / AB. OPS = OBP + SLG. ISO = SLG − AVG. BABIP = (H − HR) / (AB − SO − HR + SF). BB% = BB / PA. K% = SO / PA.</p>
        <p>
          wOBA uses the site weights BB {WOBA_WEIGHTS.bb}, HBP {WOBA_WEIGHTS.hbp}, 1B {WOBA_WEIGHTS.single}, 2B {WOBA_WEIGHTS.double}, 3B {WOBA_WEIGHTS.triple}, HR {WOBA_WEIGHTS.hr}, divided by AB + BB − IBB + SF + HBP.
        </p>
        <p>OPS+ = 100 × (OBP / league OBP + SLG / league SLG − 1). This version is league-relative and does not apply a park factor.</p>
        <h2>MLB pitchers</h2>
        <p>ERA = 9 × ER / IP. WHIP = (BB + H) / IP. K/9 = 9 × SO / IP. BB/9 = 9 × BB / IP. HR/9 = 9 × HR / IP. K-BB% = (SO − BB) / batters faced. FIP = (13 × HR + 3 × (BB + HBP) − 2 × SO) / IP + a constant that sets league FIP equal to league ERA. ERA+ = 100 × league ERA / pitcher ERA, without a park factor.</p>
        <h2>Sources</h2>
        <p>MLB totals come from the Lahman Baseball Database, 2025 release, covering the 2025 season on this site. The database is copyright 1996–2025 SABR, via donation from Sean Lahman, and is licensed under CC BY-SA 3.0. The derived file used here is shared under that same license.</p>
        <p>NBA scores, teams, and rosters come from the BALLDONTLIE API when a key is configured. Responses are cached on the server: 10 minutes for games, 24 hours for teams and rosters, and upstream calls are limited so public traffic stays within the free-tier rate limit. Player-profile seasons and regular-season or postseason splits currently use the Sample Analytics Dataset. The server-side data layer is ready to read BALLDONTLIE GOAT season averages, team season averages, advanced V2, tracking, shot defense, and shooting splits when that tier is enabled. The API key stays on the server.</p>
        <p>Team Power Rankings are ordered purely by Net Rating, highest first. There is no composite formula. Net rating is offense rating minus defense rating on the Sample Team Power Ratings set. The Today snapshot and the Teams table use that same order. Other columns can be sorted without changing the Rank figure, which stays the Net Rating rank.</p>
        <p>NBA Lineup Data uses the Sample Lineup & On/Off Dataset. Offensive rating is 100 × points / possessions, defensive rating is 100 × opponent points / possessions, and net rating is the difference. Pace is 48 × possessions / minutes. NET SWING is the combination’s net rating minus the club’s overall net rating in the same window. Teammate Support is the sample net rating of possessions a teammate shared with the selected group. The opponent 3-point luck slider blends opponent three-point makes toward a 36.2% league mark and recomputes defensive rating. GOAT game lineups can later identify starters and bench players on the server; on/off rates stay on the sample stint model until a possession feed is mapped. If a club missed the postseason, the lineup view stays empty for that split.</p>
        <p>MLB player profiles can switch among the Lahman seasons that player actually recorded, and between regular season and postseason. If the player did not appear in the postseason that year, the profile stays empty rather than repeating the regular-season line.</p>
        <h2>Independence</h2>
        <p>{BRAND.name} is an independent sports statistics website and is not affiliated with, endorsed by, or sponsored by the NBA, MLB, NFL, any professional sports league, team, players association, or BALLDONTLIE. Team abbreviations and player names are used only to identify public statistical records. The site does not use league logos, team logos, or player photographs, and it does not sell merchandise.</p>
      </section>
    </main>
  );
}
