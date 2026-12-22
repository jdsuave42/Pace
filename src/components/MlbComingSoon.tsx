import Link from "next/link";

export default function MlbComingSoon() {
  return (
    <main>
      <section className="card mlb-lock" aria-labelledby="mlb-lock-title">
        <p className="kicker">Ballpark desk</p>
        <h1 id="mlb-lock-title">MLB · Coming Soon</h1>
        <p>The baseball desk is locked while it is finished for launch. Leaderboards, player pages, and the MLB Query Lab stay closed until then.</p>
        <p className="muted">The NBA desk is open now.</p>
        <div className="actions">
          <Link className="btn primary" href="/">Open the NBA Dashboard</Link>
          <Link className="btn" href="/nba/query">NBA Query Lab</Link>
        </div>
      </section>
    </main>
  );
}
