"use client";

import { useEffect, useState } from "react";
import type { NbaTeam } from "@/lib/types";

type RosterPlayer = { id: string | number; name: string; pos: string };

export default function TeamsPage() {
  const [teams, setTeams] = useState<NbaTeam[]>([]);
  const [live, setLive] = useState(false);
  const [active, setActive] = useState<NbaTeam | null>(null);
  const [roster, setRoster] = useState<RosterPlayer[]>([]);
  const [note, setNote] = useState("");

  useEffect(() => {
    fetch("/api/teams")
      .then((r) => r.json())
      .then((payload: { teams: NbaTeam[]; live: boolean }) => {
        setTeams(payload.teams);
        setLive(payload.live);
      });
  }, []);

  useEffect(() => {
    if (!active) return;
    const q = new URLSearchParams();
    if (active.id) q.set("teamId", String(active.id));
    q.set("abbr", active.abbr);
    fetch(`/api/roster?${q}`)
      .then((r) => r.json())
      .then((payload: { players: RosterPlayer[]; live: boolean; note?: string }) => {
        setRoster(payload.players);
        setNote(payload.note ?? (payload.live ? "Live roster." : "Sample roster."));
      });
  }, [active]);

  return (
    <main>
      <div className="hero">
        <div>
          <h1>NBA team directory</h1>
          <p>Open a team to see its roster. Badges use abbreviations, not league marks.</p>
        </div>
        <span className={`pill ${live ? "live" : "sample"}`}>{live ? "Live BALLDONTLIE API" : "Sample directory"}</span>
      </div>
      <div className="teams">
        {teams.map((team) => (
          <button key={team.abbr} className="card teamcard" onClick={() => setActive(team)}>
            <div className="mono">{team.abbr}</div>
            <strong>{team.fullName}</strong>
            <div className="muted">{team.conference}</div>
          </button>
        ))}
      </div>
      {active && (
        <section className="card" style={{ marginTop: 14 }}>
          <h2 style={{ marginTop: 0 }}>{active.fullName}</h2>
          <p className="muted">{note}</p>
          <ul>
            {roster.map((p) => (
              <li key={String(p.id)}>{p.name} · {p.pos}</li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
