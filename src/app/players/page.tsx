"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSport } from "@/components/AppShell";
import { initials } from "@/lib/format";
import type { AnalyticsPayload, MlbRole, PlayerRow } from "@/lib/types";

export default function PlayersPage() {
  const [sport] = useSport();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const load = async () => {
      if (sport === "nba") {
        const data = (await fetch("/api/analytics?sport=nba").then((r) => r.json())) as AnalyticsPayload;
        setPlayers(data.players);
        setNote(data.modeLabel);
        return;
      }
      if (role === "pitchers") {
        const data = (await fetch("/api/analytics?sport=mlb&role=pitchers").then((r) => r.json())) as AnalyticsPayload;
        setPlayers(data.players);
        setNote(data.modeLabel);
        return;
      }
      const data = (await fetch("/api/analytics?sport=mlb&role=hitters").then((r) => r.json())) as AnalyticsPayload;
      setPlayers(data.players);
      setNote(data.modeLabel);
    };
    load().catch(() => setPlayers([]));
  }, [sport, role]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return players
      .filter((p) => !needle || `${p.name} ${p.team}`.toLowerCase().includes(needle))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [players, q]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Name index</p>
          <h1>Players</h1>
          <p>Open a name to read the scouting ledger. Marks are initials, not photographs.</p>
        </div>
        <span className="statusline">{note}</span>
      </div>
      <div className="toolbar">
        {sport === "mlb" && (
          <>
            <button type="button" className={`chip ${role === "hitters" ? "on" : ""}`} aria-pressed={role === "hitters"} onClick={() => setRole("hitters")}>Hitters</button>
            <button type="button" className={`chip ${role === "pitchers" ? "on" : ""}`} aria-pressed={role === "pitchers"} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a name" aria-label="Filter the player index" />
      </div>
      <div className="ledger">
        {rows.map((p) => (
          <Link key={p.id} href={`/player/${sport}/${p.id}`} className="playerrow">
            <span className="mono">{initials(p.name)}</span>
            <strong>{p.name}</strong>
            <span className="muted">{p.team} · {p.pos}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
