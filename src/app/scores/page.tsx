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

  useEffect(() => {
    fetch(`/api/games?date=${date}`)
      .then((r) => r.json())
      .then((payload: { games: NbaGame[]; live: boolean; note: string }) => {
        setGames(payload.games);
        setLive(payload.live);
        setNote(payload.note);
      });
  }, [date]);

  return (
    <main>
      <div className="hero">
        <div>
          <h1>NBA scoreboard</h1>
          <p>Date navigation with cached game results.</p>
        </div>
        <span className={`pill ${live ? "live" : "sample"}`}>{live ? "Live BALLDONTLIE API" : "Sample scoreboard"}</span>
      </div>
      <div className="toolbar">
        <button className="btn" onClick={() => setDate((d) => shift(d, -1))}>Previous day</button>
        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <button className="btn" onClick={() => setDate((d) => shift(d, 1))}>Next day</button>
      </div>
      <p className="muted">{note}</p>
      <div className="games" style={{ marginTop: 12 }}>
        {games.length === 0 && <p className="muted">No games on this date.</p>}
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
