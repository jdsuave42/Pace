import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { LEGAL } from "@/lib/legal";

export const metadata: Metadata = { title: `Privacy Policy · ${BRAND.name}` };

export default function PrivacyPage() {
  return (
    <main className="legal">
      <p className="kicker">Legal</p>
      <h1>Privacy Policy</h1>
      <p className="muted">Effective {LEGAL.effectiveDate}</p>
      <p>
        This policy describes how {BRAND.name}, operated by {LEGAL.owner}, handles information when you visit the website. The website has no user accounts, no payments, no newsletter, and no contact form.
      </p>
      <h2>What the website stores on your device</h2>
      <p>
        The website does not set cookies and does not use advertising or analytics trackers. It stores two preferences in your browser’s local storage: whether you last chose the NBA or MLB view, and whether you last chose the light or dark theme. Those values stay on your device until you clear site data. They are not sent to {BRAND.name} as a profile.
      </p>
      <h2>Server and hosting logs</h2>
      <p>
        The hosting provider that serves this website may automatically record standard technical logs, such as IP address, browser type, requested URL, date and time, and error details. Those logs are used to operate, secure, and troubleshoot the website. {BRAND.name} does not use them to build advertising profiles.
      </p>
      <h2>Sports data providers</h2>
      <p>
        When a BALLDONTLIE API key is configured, the website’s server requests NBA scores, teams, and rosters from BALLDONTLIE. Those requests are made by the server, not by your browser, and the API key is not sent to visitors. MLB figures are loaded from a dataset stored with the website and derived from the Lahman Baseball Database. Visiting a player page does not create an account with those providers.
      </p>
      <h2>Retention</h2>
      <p>
        Local storage remains on your device until you delete it. In-memory server caches for scores and directories expire on their own schedule and are not a visitor profile. Hosting logs are retained according to the hosting provider’s practices.
      </p>
      <h2>Children</h2>
      <p>
        The website is a general-audience statistics site. It is not directed at children under 13, and it does not knowingly collect personal information from children under 13. If you believe a child has sent personal information to {LEGAL.email}, contact that address and the information will be deleted if it is in {LEGAL.owner}’s possession.
      </p>
      <h2>Privacy rights</h2>
      <p>
        Depending on where you live, including under the California Consumer Privacy Act or the GDPR where those laws apply, you may have rights to request access to, correction of, or deletion of personal information, or to object to certain processing. Because the website has no accounts, the personal information that may exist is limited to hosting logs and any message you send to {LEGAL.email}. {BRAND.name} does not sell personal information and does not share it for cross-context behavioral advertising.
      </p>
      <h2>Contact</h2>
      <p>
        Privacy requests: {LEGAL.email}. Operator: {LEGAL.owner}.
      </p>
    </main>
  );
}
