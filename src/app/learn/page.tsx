import Link from "next/link";

export const metadata = {
  title: "Learn · Pace & Pitch",
  description: "Plain-English NBA explainers for shooting efficiency, pace, net rating, and small lineup samples.",
};

const NOTES = [
  {
    title: "Shooting efficiency",
    body: "Shooting efficiency asks how many points a player gets from the shots and free throws they use. A higher mark means the scoring came with less waste. On this desk it is the same idea as true shooting percentage, written in plain language for a first read.",
  },
  {
    title: "Per-36 and per-100",
    body: "Per-36 scales a rate to 36 minutes so a starter and a shorter-minute player can be compared on the same clock. Per-100 scales a team or lineup rate to 100 possessions, which is the usual base for offense rating, defense rating, and net rating.",
  },
  {
    title: "Net rating",
    body: "Net rating is offense rating minus defense rating. A positive net rating means the team or lineup scored more than it allowed per 100 possessions in that sample.",
  },
  {
    title: "Small lineup samples",
    body: "A five-man group can look brilliant or broken after a short run of minutes. Pace & Pitch marks small samples and keeps the possession and minute floors visible so a hot night is not mistaken for a stable lineup.",
  },
];

export default function LearnPage() {
  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Learn</h1>
          <p>Short explainers for the NBA numbers on this site. The glossary and formula notes stay one click away.</p>
        </div>
      </div>
      <div className="hub-grid">
        {NOTES.map((note) => (
          <section className="card" key={note.title}>
            <h2>{note.title}</h2>
            <p>{note.body}</p>
          </section>
        ))}
      </div>
      <p className="actions">
        <Link className="btn primary" href="/glossary">Open the glossary</Link>
        <Link className="btn" href="/methodology">Read the formulas</Link>
      </p>
    </main>
  );
}
