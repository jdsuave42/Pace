"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ScatterPlot from "./ScatterPlot";
import { useSport } from "./AppShell";
import { fmt, fmtAvg, fmtPct, initials, percentileColor } from "@/lib/format";
import type { AnalyticsPayload, MetricDef, MlbRole, PlayerRow } from "@/lib/types";

function cell(metric: MetricDef, value: number): string {
  if (metric.kind === "pct") return fmtPct(value, metric.digits);
  if (metric.kind === "avg") return fmtAvg(value);
  return fmt(value, metric.digits);
}

export default function StatsBoard() {
  const [sport] = useSport();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [q, setQ] = useState("");
  const [team, setTeam] = useState("ALL");
  const [pos, setPos] = useState("ALL");
  const [sortKey, setSortKey] = useState("pp");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [picked, setPicked] = useState<string[]>([]);
  const [xKey, setXKey] = useState("ts");
  const [yKey, setYKey] = useState("pts");
  const [error, setError] = useState("");

  useEffect(() => {
    setData(null);
    setPicked([]);
    const params = new URLSearchParams({ sport });
    if (sport === "mlb") params.set("role", role);
    fetch(`/api/analytics?${params}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Could not load analytics");
        return r.json();
      })
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        const keys = payload.metrics.map((m) => m.key);
        setXKey(keys.includes("ts") ? "ts" : keys[0]);
        setYKey(keys.includes("pts") ? "pts" : keys[1] ?? keys[0]);
        setSortKey(keys.includes("pp") ? "pp" : keys[0]);
        setError("");
      })
      .catch((err: Error) => setError(err.message));
  }, [sport, role]);

  const teams = useMemo(() => Array.from(new Set(data?.players.map((p) => p.team) ?? [])).sort(), [data]);
  const positions = useMemo(() => Array.from(new Set(data?.players.map((p) => p.pos) ?? [])).sort(), [data]);

  const rows = useMemo(() => {
    const list = (data?.players ?? []).filter((p) => {
      const hay = `${p.name} ${p.team}`.toLowerCase();
      return hay.includes(q.toLowerCase()) && (team === "ALL" || p.team === team) && (pos === "ALL" || p.pos === pos);
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => ((a.values[sortKey] ?? 0) - (b.values[sortKey] ?? 0)) * dir);
  }, [data, q, team, pos, sortKey, sortDir]);

  function onHeader(key: string) {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
    setPicked((prev) => {
      const next = prev.includes(key) ? prev : [...prev, key].slice(-2);
      if (next.length === 1) setXKey(next[0]);
      if (next.length === 2) {
        setXKey(next[0]);
        setYKey(next[1]);
      }
      return next;
    });
  }

  return (
    <main>
      <div className="hero">
        <div>
          <h1>{sport === "nba" ? "NBA player board" : "MLB player board"}</h1>
          <p>{data?.seasonLabel ?? "Loading"} · click two column headers to plot them</p>
        </div>
        {data && <span className={`pill ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>}
      </div>
      {data && <p className="muted">{data.note}</p>}
      {error && <p className="muted">{error}</p>}
      <div className="toolbar">
        {sport === "mlb" && (
          <>
            <button className={`chip ${role === "hitters" ? "on" : ""}`} onClick={() => setRole("hitters")}>Hitters</button>
            <button className={`chip ${role === "pitchers" ? "on" : ""}`} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players" />
        <select value={team} onChange={(e) => setTeam(e.target.value)}>
          <option value="ALL">All teams</option>
          {teams.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={pos} onChange={(e) => setPos(e.target.value)}>
          <option value="ALL">All positions</option>
          {positions.map((p) => <option key={p}>{p}</option>)}
        </select>
        {data && (
          <>
            <select value={xKey} onChange={(e) => setXKey(e.target.value)} aria-label="X axis">
              {data.metrics.map((m) => <option key={m.key} value={m.key}>X: {m.label}</option>)}
            </select>
            <select value={yKey} onChange={(e) => setYKey(e.target.value)} aria-label="Y axis">
              {data.metrics.map((m) => <option key={m.key} value={m.key}>Y: {m.label}</option>)}
            </select>
          </>
        )}
      </div>
      <div className="grid2">
        <section className="panel">
          <div className="tablewrap">
            <table>
              <thead>
                <tr>
                  <th className="left">Player</th>
                  <th>Team</th>
                  <th>Pos</th>
                  {data?.metrics.map((m) => (
                    <th key={m.key} className={picked.includes(m.key) ? "pick" : ""} onClick={() => onHeader(m.key)}>
                      {m.label}{sortKey === m.key ? (sortDir === "desc" ? " ↓" : " ↑") : ""}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <PlayerLine key={p.id} player={p} metrics={data?.metrics ?? []} sport={sport} />
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel">
          {data && <ScatterPlot players={rows} metrics={data.metrics} xKey={xKey} yKey={yKey} />}
        </section>
      </div>
    </main>
  );
}

function PlayerLine({ player, metrics, sport }: { player: PlayerRow; metrics: MetricDef[]; sport: string }) {
  return (
    <tr>
      <td className="left">
        <Link href={`/player/${sport}/${player.id}`} className="who">
          <span className="mono">{initials(player.name)}</span>
          <span>{player.name}</span>
        </Link>
      </td>
      <td>{player.team}</td>
      <td>{player.pos}</td>
      {metrics.map((m) => {
        const pct = player.percentiles[m.key] ?? 0;
        return (
          <td key={m.key}>
            <span className="badge" style={{ background: percentileColor(pct) }} title={`${pct}th percentile`}>
              {cell(m, player.values[m.key] ?? 0)}
            </span>
          </td>
        );
      })}
    </tr>
  );
}
