import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: `Disclaimer · ${BRAND.name}` };

export default function DisclaimerPage() {
  return (
    <main className="legal">
      <p className="kicker">Legal</p>
      <h1>Disclaimer</h1>
      <p className="muted">Effective {LEGAL.effectiveDate}</p>
      <h2>Independent website</h2>
      <p>
        {BRAND.name} is an independent website. It is not affiliated with, endorsed by, or sponsored by the NBA, MLB, NFL, any professional sports league, any team, any players association, or BALLDONTLIE. All team names, player names, league names, and trademarks belong to their respective owners and are used only for informational and editorial identification.
      </p>
      <h2>Informational and entertainment use only</h2>
      <p>
        All statistics, scores, charts, rankings, and derived figures on {BRAND.name} are provided for informational and entertainment purposes only. They are not betting advice, gambling advice, handicapping advice, or financial advice. Nothing on this website is a recommendation to place, avoid, or change any wager, or to make any financial decision.
      </p>
      <p>
        Figures may be delayed, incomplete, or inaccurate. Sample NBA statistics are illustrative and are labeled when shown. Always verify important figures independently. {LEGAL.owner} is not responsible for decisions made in reliance on this website.
      </p>
      <h2>Contact</h2>
      <p>{LEGAL.owner}. {LEGAL.email}</p>
    </main>
  );
}
