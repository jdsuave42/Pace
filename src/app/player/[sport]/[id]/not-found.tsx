import Link from "next/link";

export default function PlayerNotFound() {
  return (
    <main>
      <section className="card" role="status">
        <h1>Player not found</h1>
        <p>No NBA player matches that id.</p>
        <p className="actions">
          <Link className="btn primary" href="/nba">NBA Dashboard</Link>
          <Link className="btn" href="/">Search</Link>
        </p>
      </section>
    </main>
  );
}
