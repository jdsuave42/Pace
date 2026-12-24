"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useSport } from "./AppShell";
import { MetricSortLabel } from "@/components/MetricTooltip";
import MetricTooltip from "@/components/MetricTooltip";
import { showMetric, leagueSpan } from "@/lib/display";
import { ChevronDown, ChevronUp } from "lucide-react";
import Monogram from "@/components/Monogram";
import type { AnalyticsPayload, MetricDef, MlbRole, PlayerRow } from "@/lib/types";
import LastUpdated from "@/components/LastUpdated";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import PlayerSearchField from "@/components/PlayerSearchField";
import { playerMatchesQuery } from "@/lib/player-search";
import { nbaSeasonLabel } from "@/lib/season";

export default function StatsBoard() {
  const [sport] = useSport();
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [q, setQ] = useState("");
  const [team, setTeam] = useState("ALL");
  const [pos, setPos] = useState("ALL");
  const [sortKey, setSortKey] = useState("pts36");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [minMinutes, setMinMinutes] = useState("15");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "NBA Dashboard · Pace & Pitch";
  }, [sport]);

  useEffect(() => {
    setData(null);
    const params = new URLSearchParams({ sport });
    if (sport === "mlb") params.set("role", role);
    if (sport === "nba") params.set("season", nbaSeasonLabel(season));
    fetch(`/api/analytics?${params}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(sport === "nba" ? "Could not load the NBA Dashboard" : "Could not load the leaderboard");
        return r.json();
      })
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        const keys = payload.metrics.map((m) => m.key);
        const preferred = sport === "nba" ? "pts36" : role === "pitchers" ? "eraPlus" : "ops";
        setSortKey(keys.includes(preferred) ? preferred : keys[0]);
        setError("");
      })
      .catch((err: Error) => setError(err.message));
  }, [sport, role, season]);

  const teams = useMemo(() => Array.from(new Set(data?.players.map((p) => p.team) ?? [])).sort(), [data]);
  const positions = useMemo(() => Array.from(new Set(data?.players.map((p) => p.pos) ?? [])).sort(), [data]);

  const scoped = useMemo(() => {
    return (data?.players ?? []).filter((p) => (team === "ALL" || p.team === team) && (pos === "ALL" || p.pos === pos));
  }, [data, team, pos]);

  const rows = useMemo(() => {
    const floor = Number(minMinutes);
    const list = scoped.filter((p) => playerMatchesQuery(p, q) && (!Number.isFinite(floor) || minMinutes === "" || (p.values.min ?? 0) > floor));
    const dir = sortDir === "asc" ? 1 : -1;
    // Players without the figure go last in either direction.
    return [...list].sort((a, b) => {
      const left = a.values[sortKey];
      const right = b.values[sortKey];
      if (left == null || right == null) return Number(left == null) - Number(right == null);
      return (left - right) * dir;
    });
  }, [scoped, q, sortKey, sortDir, minMinutes]);

  const callouts = useMemo(() => {
    if (!data) return [];
    const chosen = data.metrics.slice(0, 4).map((m) => m.key);
    return chosen.map((key) => {
      const metric = data.metrics.find((m) => m.key === key) ?? data.metrics[0];
      return { metric, avg: leagueSpan(rows.length ? rows : data.players, metric.key).avg };
    });
  }, [data, rows]);

  function onHeader(key: string) {
    if (sortKey === key) setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setSortKey(key);
      setSortDir("desc");
    }
  }

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">{sport === "nba" ? "Hardwood desk" : "Ballpark desk"}</p>
          <h1>NBA Dashboard</h1>
          <p>{data?.seasonLabel ?? "Loading"} · sort any column and read the league-average strip above the table</p>
        </div>
        {data && (
          <div>
            <span className={`statusline ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>
            <LastUpdated at={data.updatedAt} />
          </div>
        )}
      </div>
      {data && <p className="muted">{data.note}</p>}
      {error && <p className="muted">{error}</p>}
      <div className="toolbar">
        {sport === "nba" && <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />}
        {sport === "mlb" && (
          <>
            <button type="button" className={`chip ${role === "hitters" ? "on" : ""}`} aria-pressed={role === "hitters"} onClick={() => setRole("hitters")}>Hitters</button>
            <button type="button" className={`chip ${role === "pitchers" ? "on" : ""}`} aria-pressed={role === "pitchers"} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <PlayerSearchField
          players={scoped}
          value={q}
          onChange={setQ}
          onSelect={(player) => {
            setQ(player.name);
            setTeam("ALL");
            setPos("ALL");
          }}
          placeholder="Filter by name or club"
          ariaLabel="Filter players by name or club"
        />
        <select value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Filter by club">
          <option value="ALL">All clubs</option>
          {teams.map((t) => <option key={t}>{t}</option>)}
        </select>
        <select value={pos} onChange={(e) => setPos(e.target.value)} aria-label="Filter by position">
          <option value="ALL">All positions</option>
          {positions.map((p) => <option key={p}>{p}</option>)}
        </select>
        {sport === "nba" && (
          <label className="floor">
            Min minutes
            <input value={minMinutes} onChange={(e) => setMinMinutes(e.target.value)} inputMode="decimal" aria-label="Minimum minutes per game" />
          </label>
        )}
      </div>
      {sport === "nba" && data && data.players.length === 0 && (
        <section className="card" role="status">
          <h2>Season not available</h2>
          <p>No {nbaSeasonLabel(season)} player rates are available on this desk.</p>
          <p><Link className="btn primary" href="/nba?season=2026-27">Back to 2026-27</Link></p>
        </section>
      )}
      {data && data.players.length > 0 && (
        <div className="callouts" aria-label="League averages for the names currently listed">
          {callouts.map(({ metric, avg }) => (
            <div className="callout" key={metric.key}>
              <span>Listed average · {sport === "nba" ? <MetricTooltip id={metric.key} label={metric.label} /> : metric.label}</span>
              <strong>{showMetric(metric, avg)}</strong>
            </div>
          ))}
        </div>
      )}
      {(!data || data.players.length > 0) && <section className="panel">
        <div className="section-label">
          <span>{data ? `${rows.length} names` : "Loading names…"}</span>
          <span>Rates and per-36 figures</span>
        </div>
        <div className="tablewrap">
          <table>
            <caption>{sport === "nba" ? "NBA" : "MLB"} player figures. Activate a column heading to sort.</caption>
            <thead>
              <tr>
                <th className="left" scope="col">Player</th>
                <th scope="col">Club</th>
                <th scope="col">Pos</th>
                {data?.metrics.map((m) => (
                  <th key={m.key} scope="col" className={sortKey === m.key ? "sorted" : ""} aria-sort={sortKey === m.key ? (sortDir === "desc" ? "descending" : "ascending") : "none"}>
                    {sport === "nba" ? (
                      <MetricSortLabel id={m.key}>
                        <button type="button" onClick={() => onHeader(m.key)}>
                          {m.label}{sortKey === m.key ? (sortDir === "desc" ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />) : null}
                        </button>
                      </MetricSortLabel>
                    ) : (
                      <button type="button" onClick={() => onHeader(m.key)}>
                        {m.label}{sortKey === m.key ? (sortDir === "desc" ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronUp size={14} aria-hidden="true" />) : null}
                      </button>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <PlayerLine key={p.id} player={p} metrics={data?.metrics ?? []} sport={sport} season={season} />
              ))}
            </tbody>
          </table>
        </div>
      </section>}
    </main>
  );
}

function PlayerLine({ player, metrics, sport, season }: { player: PlayerRow; metrics: MetricDef[]; sport: string; season: number }) {
  const href = sport === "nba" ? `/player/${sport}/${player.id}?season=${nbaSeasonLabel(season)}` : `/player/${sport}/${player.id}`;
  return (
    <tr>
      <td className="left">
        <Link href={href} className="who">
          <Monogram name={player.name} team={player.team} />
          <span>{player.name}</span>
        </Link>
      </td>
      <td>{player.team}</td>
      <td>{player.pos}</td>
      {metrics.map((m) => (
        <td className="stat" key={m.key}>{showMetric(m, player.values[m.key])}</td>
      ))}
    </tr>
  );
}
