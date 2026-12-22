"use client";

import { useEffect, useState } from "react";
import type { NbaGame } from "@/lib/types";

function shift(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export default function ScoresPage() {
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [games, setGames] = useState<NbaGame[]>([]);
  const [note, setNote] = useState("");
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/games?date=${date}`)
      .then((r) => r.json())
      .then((payload: { games: NbaGame[]; live: boolean; note: string }) => {
        setGames(payload.games);
        setLive(payload.live);
        setNote(payload.note);
        setLoading(false);
      })
      .catch(() => {
        setGames([]);
        setNote("The scoreboard could not be loaded.");
        setLoading(false);
      });
  }, [date]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Scoreboard</h1>
          <p>Move the date to read another night’s NBA results.</p>
        </div>
        <span className={`statusline ${live ? "live" : "sample"}`}>{loading ? "Loading scoreboard" : live ? "Live BALLDONTLIE API" : "Sample scoreboard"}</span>
      </div>
      <div className="toolbar">
        <button type="button" className="btn" onClick={() => setDate((d) => shift(d, -1))}>Previous night</button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Score date" />
        <button type="button" className="btn" onClick={() => setDate((d) => shift(d, 1))}>Next night</button>
      </div>
      <p className="muted">{loading ? "Reading this night’s slate…" : note}</p>
      <div className="games" style={{ marginTop: 12 }}>
        {!loading && games.length === 0 && <p className="muted">No games on this date.</p>}
        {games.map((g) => (
          <article className="card game" key={g.id}>
            <div className="muted">{g.status}{g.time ? ` · ${g.time}` : ""}</div>
            <div className="row"><span>{g.awayAbbr} · {g.awayName}</span><strong className="score">{g.awayScore}</strong></div>
            <div className="row"><span>{g.homeAbbr} · {g.homeName}</span><strong className="score">{g.homeScore}</strong></div>
          </article>
        ))}
      </div>
    </main>
  );
}
