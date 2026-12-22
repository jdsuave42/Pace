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
        <p>TS% = PTS / (2 × (FGA + 0.44 × FTA)). eFG% = (FGM + 0.5 × 3PM) / FGA. rTS% = player TS% minus the board’s combined TS%. AST/TO = AST / TOV. Per-36 rates scale a per-game stat by 36 / minutes. 3PAr = 3PA / FGA. FTr = FTA / FGA.</p>
        <p>P&P Index is the average of six percentile ranks: TS%, PTS/36, AST/36, REB/36, steals plus blocks per 36, and AST/TO. It is an original Pace & Pitch composite, not a third-party metric.</p>
        <h2>MLB hitters</h2>
        <p>AVG = H / AB. OBP = (H + BB + HBP) / (AB + BB + HBP + SF). SLG = total bases / AB. OPS = OBP + SLG. ISO = SLG − AVG. BABIP = (H − HR) / (AB − SO − HR + SF). BB% = BB / PA. K% = SO / PA.</p>
        <p>
          wOBA uses the site weights BB {WOBA_WEIGHTS.bb}, HBP {WOBA_WEIGHTS.hbp}, 1B {WOBA_WEIGHTS.single}, 2B {WOBA_WEIGHTS.double}, 3B {WOBA_WEIGHTS.triple}, HR {WOBA_WEIGHTS.hr}, divided by AB + BB − IBB + SF + HBP.
        </p>
        <p>OPS+ = 100 × (OBP / league OBP + SLG / league SLG − 1). This version is league-relative and does not apply a park factor.</p>
        <h2>MLB pitchers</h2>
        <p>ERA = 9 × ER / IP. WHIP = (BB + H) / IP. K/9 = 9 × SO / IP. BB/9 = 9 × BB / IP. HR/9 = 9 × HR / IP. K-BB% = (SO − BB) / batters faced. FIP = (13 × HR + 3 × (BB + HBP) − 2 × SO) / IP + a constant that sets league FIP equal to league ERA. ERA+ = 100 × league ERA / pitcher ERA, without a park factor.</p>
        <p>Hitter and pitcher P&P Index values average the percentile ranks of the core rate stats listed on each board, with lower-is-better rates inverted.</p>
        <h2>Sources</h2>
        <p>MLB totals come from the Lahman Baseball Database, 2025 release, covering the 2025 season on this site. The database is copyright 1996–2025 SABR, via donation from Sean Lahman, and is licensed under CC BY-SA 3.0. The derived file used here is shared under that same license.</p>
        <p>NBA scores, teams, and rosters come from the BALLDONTLIE API when a key is configured. Responses are cached on the server: 10 minutes for games, 24 hours for teams and rosters, and upstream calls are limited so public traffic stays within the free-tier rate limit. Season averages require a paid BALLDONTLIE tier. If that endpoint is unavailable, the Sample Analytics Dataset is shown and labeled.</p>
        <h2>Independence</h2>
        <p>{BRAND.name} is an independent sports statistics website and is not affiliated with, endorsed by, or sponsored by the NBA, MLB, NFL, any professional sports league, team, players association, or BALLDONTLIE. Team abbreviations and player names are used only to identify public statistical records. The site does not use league logos, team logos, or player photographs, and it does not sell merchandise.</p>
      </section>
    </main>
  );
}
