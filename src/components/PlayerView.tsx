"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import MetricHint from "@/components/MetricHint";
import NbaScoutCard from "@/components/NbaScoutCard";
import ProfileFilters, { EmptySplit } from "@/components/ProfileFilters";
import { BRAND, socialLabel } from "@/lib/brand";
import { leagueSpan, showMetric } from "@/lib/display";
import { initials } from "@/lib/format";
import { MLB_DESK_SEASON, NBA_DESK_SEASON, parseSeason, parseSplit, type SeasonSplit } from "@/lib/season";
import type { AnalyticsPayload, MetricDef, PlayerRow, Sport } from "@/lib/types";

export default function PlayerView({ sport, id }: { sport: Sport; id: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const fallbackSeason = sport === "mlb" ? MLB_DESK_SEASON : NBA_DESK_SEASON;
  const season = parseSeason(search.get("season"), fallbackSeason);
  const split = parseSplit(search.get("split"));
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [player, setPlayer] = useState<PlayerRow | null>(null);
  const [missing, setMissing] = useState(false);
  const [share, setShare] = useState(false);

  function writeFilters(nextSeason: number, nextSplit: SeasonSplit) {
    const params = new URLSearchParams();
    params.set("season", sport === "nba" ? `${nextSeason}-${String(nextSeason + 1).slice(2)}` : String(nextSeason));
    params.set("split", nextSplit);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    const roles = sport === "mlb" ? ["hitters", "pitchers"] : [""];
    setData(null);
    setPlayer(null);
    setMissing(false);
    let cancelled = false;
    let tries = 0;
    const load = async () => {
      for (const role of roles) {
        const params = new URLSearchParams({ sport, player: id, season: String(season), split });
        if (role) params.set("role", role);
        const response = await fetch(`/api/analytics?${params}`);
        if (response.status === 404) continue;
        const payload = (await response.json()) as AnalyticsPayload;
        const found = payload.players?.find((p) => p.id === id);
        if (found) {
          const seasons = found.seasons ?? [fallbackSeason];
          if (sport !== "nba" && !seasons.includes(season) && found.appeared === false) {
            writeFilters(seasons[seasons.length - 1] ?? fallbackSeason, split);
            return;
          }
          if (cancelled) return;
          setData(payload);
          setPlayer(found);
          if (sport === "nba" && payload.mode === "live") {
            const splits = await fetch(`/api/nba/player-splits?player=${encodeURIComponent(id)}&season=${season}&split=${split}`);
            if (splits.ok && !cancelled) {
              const body = await splits.json() as { splitsStatus?: AnalyticsPayload["splitsStatus"]; values?: Record<string, number>; percentiles?: Record<string, number>; positionalPercentiles?: Record<string, number> };
              const merged = {
                ...found,
                values: { ...found.values, ...(body.values ?? {}) },
                percentiles: { ...found.percentiles, ...(body.percentiles ?? {}) },
                positionalPercentiles: { ...found.positionalPercentiles, ...(body.positionalPercentiles ?? {}) },
              };
              setPlayer(merged);
              setData({ ...payload, splitsStatus: body.splitsStatus, players: payload.players.map((row) => row.id === id ? merged : row) });
              if (body.splitsStatus === "warming" && tries < 8) {
                tries += 1;
                window.setTimeout(() => { void load(); }, 2000);
              }
            }
          }
          return;
        }
      }
      if (!cancelled) {
        setMissing(true);
        setPlayer(null);
      }
    };
    void load().catch(() => {
      if (!cancelled) {
        setMissing(true);
        setPlayer(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [sport, id, season, split]);

  useEffect(() => {
    if (!share) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [share]);

  const playerName = player?.name;
  useEffect(() => {
    if (playerName) document.title = `${playerName} · Pace & Pitch`;
  }, [playerName]);

  const headlines = useMemo(() => {
    if (!data) return [];
    const preferred = sport === "nba" ? ["pts36", "ts", "ast36", "rts"] : data.role === "pitchers" ? ["era", "fip", "whip", "k9"] : ["ops", "woba", "obp", "opsPlus"];
    const pool = data.rateMetrics ?? data.profileMetrics ?? data.metrics;
    return preferred.map((key) => pool.find((m) => m.key === key)).filter((m): m is MetricDef => Boolean(m));
  }, [data, sport]);

  if (missing) {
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

  if (!player || !data) {
    return <main><p className="muted">Opening the scouting ledger…</p></main>;
  }

  if (sport === "nba") {
    return (
      <NbaScoutCard
        data={data}
        player={player}
        season={season}
        split={split}
        onSeason={(next) => writeFilters(next, split)}
        onSplit={(next) => writeFilters(season, next)}
      />
    );
  }

  const appeared = player.appeared !== false;
  const profileMetrics = data.profileMetrics ?? data.rateMetrics ?? data.metrics;
  const playingTime = !appeared
    ? data.seasonLabel
    : data.role === "pitchers"
      ? `${(player.values.ip ?? 0).toFixed(1)} IP`
      : `${player.values.pa ?? 0} PA`;

  return (
    <main>
      <div className="hero">
        <div className="playerhead">
          <div className="mono">{initials(player.name)}</div>
          <div>
            <p className="kicker">Scouting ledger</p>
            <h1 className="profile-name">{player.name}</h1>
            <p className="muted">{player.teamName} · {player.team} · {player.pos} · {playingTime}</p>
            <span className={`statusline ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>
          </div>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn primary" onClick={() => setShare(true)}>Share card</button>
        <Link className="btn" href={`/compare?sport=${sport}&a=${player.id}`}>Compare</Link>
        <Link className="btn" href="/mlb/query">MLB Query Lab</Link>
      </div>
      <div className="scout-controls" role="toolbar" aria-label="Profile filters">
        <ProfileFilters
          sport="mlb"
          seasons={player.seasons ?? [season]}
          season={season}
          split={split}
          onSeason={(next) => writeFilters(next, split)}
          onSplit={(next) => writeFilters(season, next)}
        />
      </div>
      {!appeared ? (
        <EmptySplit name={player.name} season={season} split={split} sport="mlb" />
      ) : (
        <>
      <div className="headlines">
        {headlines.map((m) => (
          <div className="headline" key={m.key}>
            <MetricHint glossaryId={m.glossaryId} label={m.label} />
            <strong>{showMetric(m, player.values[m.key] ?? 0)}</strong>
          </div>
        ))}
      </div>
      <div className="ledger-grid">
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Range against the field</h2>
          <p className="muted">Each strip runs from the lowest listed figure to the highest. The tick is the average. The dot is this player.</p>
          <div className="ranges" style={{ marginTop: 16 }}>
            {profileMetrics.map((m) => {
              const span = leagueSpan(data.players, m.key);
              const value = player.values[m.key] ?? 0;
              const width = span.max - span.min || 1;
              const left = ((value - span.min) / width) * 100;
              const avgLeft = ((span.avg - span.min) / width) * 100;
              return (
                <div className="rangestrip" key={m.key}>
                  <MetricHint glossaryId={m.glossaryId} label={m.label} />
                  <div className="rangestrip-track" aria-hidden="true">
                    <i className="avg" style={{ left: `${avgLeft}%` }} />
                    <b className="dot" style={{ left: `${Math.max(0, Math.min(100, left))}%` }} />
                  </div>
                  <span className="num">{showMetric(m, value)}</span>
                  <span className="visually-hidden">
                    {m.label} {showMetric(m, value)}, field low {showMetric(m, span.min)}, average {showMetric(m, span.avg)}, high {showMetric(m, span.max)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="card">
          <h2 style={{ marginTop: 0 }}>Profile</h2>
          <p className="muted">A six-axis reading of this player against the listed field.</p>
          <ProfileRadar player={player} players={data.players} metrics={profileMetrics} />
        </section>
      </div>
        </>
      )}
      {share && (
        <div className="modalback" onClick={() => setShare(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(e) => e.stopPropagation()}>
            <div className="share">
              <img className="share-emblem" src="/images/pace-and-pitch-emblem.png" alt="" width={72} height={72} />
              <div className="kicker">Ballpark desk</div>
              <h2 id="share-title">{player.name}</h2>
              <div className="muted">{player.team} · {player.pos} · {data.seasonLabel}</div>
              <div className="sharegrid">
                {headlines.concat(profileMetrics.filter((m) => !headlines.some((h) => h.key === m.key))).slice(0, 8).map((m) => (
                  <div key={m.key}>
                    <div className="muted">{m.label}</div>
                    <strong className="num">{showMetric(m, player.values[m.key] ?? 0)}</strong>
                  </div>
                ))}
              </div>
              <div className="stamp">{BRAND.watermark}</div>
              <div className="muted" style={{ marginTop: 8 }}>{socialLabel()}</div>
            </div>
            <div className="actions">
              <button type="button" className="btn" onClick={() => setShare(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function ProfileRadar({ player, players, metrics }: { player: PlayerRow; players: PlayerRow[]; metrics: MetricDef[] }) {
  const axes = metrics.slice(0, 6);
  const cx = 160;
  const cy = 150;
  const r = 96;
  const points = axes.map((m, i) => {
    const span = leagueSpan(players, m.key);
    const raw = player.values[m.key] ?? 0;
    let t = (raw - span.min) / ((span.max - span.min) || 1);
    if (!m.higherBetter) t = 1 - t;
    const angle = (-Math.PI / 2) + (i * 2 * Math.PI) / axes.length;
    return {
      label: m.label,
      x: cx + Math.cos(angle) * r * Math.max(0.08, t),
      y: cy + Math.sin(angle) * r * Math.max(0.08, t),
      lx: cx + Math.cos(angle) * (r + 22),
      ly: cy + Math.sin(angle) * (r + 22),
      ox: cx + Math.cos(angle) * r,
      oy: cy + Math.sin(angle) * r,
    };
  });
  const poly = points.map((p) => `${p.x},${p.y}`).join(" ");
  const ring = points.map((p) => `${p.ox},${p.oy}`).join(" ");

  return (
    <svg className="radar" viewBox="0 0 320 300" role="img" aria-label={`${player.name} six-axis profile`}>
      <polygon points={ring} fill="#f7f5f0" stroke="#e2ddd3" />
      {points.map((p) => (
        <line key={p.label} x1={cx} y1={cy} x2={p.ox} y2={p.oy} stroke="#e2ddd3" />
      ))}
      <polygon points={poly} fill="color-mix(in srgb, var(--accent) 22%, white)" stroke="var(--accent)" strokeWidth="2" />
      {points.map((p) => (
        <text key={`${p.label}-label`} x={p.lx} y={p.ly} textAnchor="middle" fontSize="11" fill="#1e293b">{p.label}</text>
      ))}
    </svg>
  );
}
