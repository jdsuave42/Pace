import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: `Terms of Service · ${BRAND.name}` };

export default function TermsPage() {
  return (
    <main className="legal">
      <p className="kicker">Legal</p>
      <h1>Terms of Service</h1>
      <p className="muted">Effective {LEGAL.effectiveDate}</p>
      <p>
        These Terms of Service govern use of the {BRAND.name} website, operated by {LEGAL.owner}. {BRAND.name} is a free, public, read-only sports statistics website. It does not offer accounts, payments, subscriptions, or user posts.
      </p>
      <h2>Acceptable use</h2>
      <p>
        You may browse the website and use its statistics, charts, and score displays for personal, informational, and editorial purposes. You may not scrape, crawl, or harvest the website; overload or disrupt it; attempt to access server systems or API credentials; reverse engineer the website except where the law allows; or use the website for unlawful activity. Automated collection of the pages or of the website’s own data routes is not permitted.
      </p>
      <h2>Intellectual property</h2>
      <p>
        The original code, design, charts, written explanations, sample NBA figures created for this website, and the {BRAND.name} name and presentation belong to {LEGAL.owner}, except for third-party data and materials identified below. You may not copy the website’s design or republish substantial portions of its original presentation without permission.
      </p>
      <h2>Third-party data</h2>
      <p>
        NBA scores, teams, and rosters may be retrieved from the BALLDONTLIE API. BALLDONTLIE’s terms allow lawful display of data obtained through that service and do not require attribution unless a separate agreement says otherwise. {BRAND.name} names BALLDONTLIE only as a data source and is not affiliated with BALLDONTLIE.
      </p>
      <p>
        MLB batting and pitching totals are derived from the Lahman Baseball Database, copyright 1996–2025 SABR, via donation from Sean Lahman, and are used under the Creative Commons Attribution-ShareAlike 3.0 license. Rate statistics on this website are calculated from those totals. The derived MLB dataset used by the website is shared under that same license.
      </p>
      <p>
        Team names, player names, and league names are used only to identify public statistical records. Those names and marks belong to their owners.
      </p>
      <h2>No warranty</h2>
      <p>
        The website is provided “as is” and “as available.” Statistics, scores, and derived figures may be delayed, incomplete, estimated, or inaccurate. Sample NBA figures are illustrative and are labeled as such. {LEGAL.owner} does not warrant that the website will be uninterrupted or error-free, or that any figure matches an official league record.
      </p>
      <h2>Limitation of liability</h2>
      <p>
        To the fullest extent permitted by law, {LEGAL.owner} is not liable for any indirect, incidental, special, consequential, or punitive damages, or for any loss arising from use of the website or reliance on its statistics, including decisions made from delayed or incorrect figures. The website is free, and this limitation applies to the maximum extent the law allows.
      </p>
      <h2>Third-party links</h2>
      <p>
        The website may link to third-party pages, such as a license text. Those sites are not controlled by {BRAND.name}, and their terms and privacy practices are their own.
      </p>
      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of {LEGAL.state}, without regard to conflict-of-law rules.
      </p>
      <h2>Changes</h2>
      <p>
        {LEGAL.owner} may update these terms by posting a revised version on this page with a new effective date. Continued use of the website after a change means you accept the revised terms.
      </p>
      <h2>Contact</h2>
      <p>Questions about these terms: {LEGAL.email}.</p>
    </main>
  );
}
