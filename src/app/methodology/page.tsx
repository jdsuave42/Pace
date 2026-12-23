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
        <p>FGA/36 scales field-goal attempts to 36 minutes. 3PA/36 = (3PA / MIN) × 36. FTA/36 = (FTA / MIN) × 36. League and positional percentiles rank each scored rate from 0 to 99. A higher percentile is better, including for TOV%, DRTG, DFG DIFF, and RIM DIFF, where the raw rate is inverted. Percentile bars and badges keep the percentile number, and their colors follow each metric’s Poor, Average, and Good value thresholds.</p>
        <p>When live BALLDONTLIE GOAT data is loaded, box rates are computed from GOAT season averages. Advanced ratings, rebound percentages, usage, assist percentage, potential assists, on-ball share, play-type shares, shot-defense gaps, deflections, and loose balls appear only when GOAT returns those fields. A dash means the figure is unavailable. When the key is unset, labeled sample counting lines still support the box rates so the tools keep working, and tracking figures stay blank. When the key is set and a live read fails, the desk stays blank rather than substituting sample ratings.</p>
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
        <p>NBA scores, teams, season averages, team ratings, and lineup stats come from the BALLDONTLIE GOAT API when the server key is configured. The key stays on the server. Responses are cached: about 2.5 minutes for today’s and yesterday’s games, 24 hours for teams and rosters, and 6 hours for season averages and lineups. Upstream calls are batched and capped under GOAT’s 600 requests per minute. Concurrent visitors share one in-flight refresh so the same game is not fetched twice.</p>
        <p>The desk uses three refresh tiers. Every 2 to 3 minutes it checks today’s and yesterday’s games. As soon as a game is newly marked Final, it refreshes that game’s box score, advanced stats, season averages, Power Rankings, Query Lab, search index, GOAT lineup rows, game lineups, and plays, then rebuilds On/Offs. Around 3:30 AM ET and 9:30 AM ET it runs a full sync for slower GOAT endpoints — tracking, play type, defense, shooting, and hustle — plus official stat corrections and recomputed percentiles. Past seasons back to 2020 are cached once in a historical backfill. A Last updated time shows when the latest check finished. If the key is unset, the site falls back to labeled sample counting lines and leaves tracking figures blank. If the key is set and a live read fails, sample ratings are not substituted.</p>
        <p>Team Power Rankings are ordered purely by Net Rating, highest first. There is no composite formula. Live net rating is the GOAT team net rating, or offense rating minus defense rating when both GOAT ratings are present. Shot making, turnover rate, and free-throw rate are computed from GOAT team totals. The Today snapshot and the Teams table use that same order. Other columns can be sorted without changing the Rank figure, which stays the Net Rating rank.</p>
        <p>NBA Lineup Data uses GOAT five-player lineup stats when they are available. Shared minutes are the sum of those lineup minutes. Offensive rating, defensive rating, net rating, pace, true shooting, effective field-goal percentage, turnover percentage, and rebound percentages are possession-weighted from the GOAT lineup rows. NET SWING is the combination’s net rating minus the club’s overall net rating in the same window. On/Offs compare the club with one player on the floor and off it. Finished games are parsed once from BALLDONTLIE plays and game lineups, then kept on disk. That background parse fills the missing four factors, garbage-time and clutch filters, the shooting-luck adjustment, six-factor on/offs, and ridge RAPM when the play text supports them. Play parsing stays on the background queue and does not hold up core page loads. If a club missed the postseason, the lineup view stays empty for that split. When the key is unset, labeled sample stints remain the fallback. When the key is set and live lineup stats cannot be loaded, the lineup view stays empty.</p>
        <p>MLB player profiles can switch among the Lahman seasons that player actually recorded, and between regular season and postseason. If the player did not appear in the postseason that year, the profile stays empty rather than repeating the regular-season line.</p>
        <h2>Independence</h2>
        <p>{BRAND.name} is an independent sports statistics website and is not affiliated with, endorsed by, or sponsored by the NBA, MLB, NFL, any professional sports league, team, players association, or BALLDONTLIE. Team abbreviations and player names are used only to identify public statistical records. The site does not use league logos, team logos, or player photographs, and it does not sell merchandise.</p>
      </section>
    </main>
  );
}
