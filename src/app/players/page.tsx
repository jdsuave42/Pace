"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSport } from "@/components/AppShell";
import { PLAIN_LABELS, useDepth } from "@/lib/depth";
import { initials } from "@/lib/format";
import type { AnalyticsPayload, PlayerRow } from "@/lib/types";

const PCT = new Set(["ts", "efg", "tovPct", "ftr", "tpar"]);
function formatRate(key: string, value: number): string {
  return PCT.has(key) ? `${(value * 100).toFixed(1)}%` : value.toFixed(1);
}

const SIMPLE = ["ts", "pts36", "ast36", "reb36"] as const;
const DEEP = ["ts", "efg", "pts36", "ast36", "reb36", "stl36", "blk36", "tovPct", "ftr", "tpar"] as const;

export default function PlayersPage() {
  const [sport] = useSport();
  const { mode } = useDepth();
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    fetch("/api/analytics?sport=nba")
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        setPlayers(payload.players);
        setNote(payload.modeLabel);
      })
      .catch(() => setPlayers([]));
  }, [sport]);

  const columns = mode === "deep" ? DEEP : SIMPLE;
  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return players
      .filter((player) => !needle || `${player.name} ${player.team}`.toLowerCase().includes(needle))
      .sort((a, b) => (b.values.ts ?? 0) - (a.values.ts ?? 0));
  }, [players, q]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Players</h1>
          <p>Rate and efficiency board. Open a name for the scouting card. Marks are initials, not photographs.</p>
        </div>
        <span className="statusline sample">{note || "Sample Analytics Dataset"}</span>
      </div>
      <div className="toolbar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a name" aria-label="Filter the player board" />
        <Link className="btn" href="/chart-lab">Plot two rates in Chart Lab</Link>
        <Link className="btn" href="/compare">Compare two players</Link>
      </div>
      <section className="panel">
        <div className="tablewrap">
          <table>
            <caption>{mode === "simple" ? "Simple view: shooting efficiency and per-36 rates." : "Deep Dive: efficiency, per-36 rates, and shot rates."}</caption>
            <thead>
              <tr>
                <th className="left">Player</th>
                <th>Club</th>
                {columns.map((key) => <th key={key}>{mode === "simple" ? PLAIN_LABELS[key] ?? key : key}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((player) => (
                <tr key={player.id}>
                  <td className="left">
                    <Link className="who" href={`/player/nba/${player.id}`}>
                      <span className="mono">{initials(player.name)}</span>
                      {player.name}
                    </Link>
                  </td>
                  <td>{player.team}</td>
                  {columns.map((key) => (
                    <td className="stat" key={key}>
                      {formatRate(key, player.values[key] ?? 0)}
                      {mode === "deep" && player.percentiles[key] != null ? <small className="rank-inline"> {player.percentiles[key]}</small> : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
