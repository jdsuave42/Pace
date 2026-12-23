"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useSport } from "./AppShell";
import { PercentileBadge } from "@/components/PercentileBadge";
import MetricTooltip from "@/components/MetricTooltip";
import { showMetric } from "@/lib/display";
import { metricTier } from "@/lib/percentile";
import type { AnalyticsPayload, MetricDef, MlbRole } from "@/lib/types";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import PlayerSearchField from "@/components/PlayerSearchField";
import { nbaSeasonLabel } from "@/lib/season";

export default function CompareView() {
  const [sport] = useSport();
  const params = useSearchParams();
  const { season, seasons, setSeason } = useNbaSeason();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [a, setA] = useState(params.get("a") ?? "");
  const [b, setB] = useState(params.get("b") ?? "");
  const [aQuery, setAQuery] = useState("");
  const [bQuery, setBQuery] = useState("");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    const q = new URLSearchParams({ sport });
    if (sport === "mlb") q.set("role", role);
    if (sport === "nba") q.set("season", nbaSeasonLabel(season));
    setLoadError("");
    fetch(`/api/analytics?${q}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        // Open on the two biggest regular scorers, so the first view is a matchup fans recognise.
        const regulars = payload.players.filter((p) => (p.values.min ?? 0) >= 25 && (p.values.gp ?? 99) >= 5);
        const pool = regulars.length >= 2 ? regulars : payload.players;
        const ranked = [...pool].sort((a, b) => (b.values.pts36 ?? 0) * (b.values.min ?? 0) - (a.values.pts36 ?? 0) * (a.values.min ?? 0));
        setA((cur) => cur || ranked[0]?.id || "");
        setB((cur) => cur || ranked[1]?.id || ranked[0]?.id || "");
      })
      .catch(() => setLoadError("Player figures could not be loaded. Refresh the page to try again."));
  }, [sport, role, season]);

  const left = data?.players.find((p) => p.id === a);
  const right = data?.players.find((p) => p.id === b);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Side by side</p>
          <h1>Compare</h1>
          <p>Two names from the same desk, with the gap between their figures.</p>
        </div>
      </div>
      <div className="toolbar">
        {sport === "nba" && <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />}
        {sport === "mlb" && (
          <>
            <button type="button" className={`chip ${role === "hitters" ? "on" : ""}`} aria-pressed={role === "hitters"} onClick={() => setRole("hitters")}>Hitters</button>
            <button type="button" className={`chip ${role === "pitchers" ? "on" : ""}`} aria-pressed={role === "pitchers"} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <PlayerSearchField
          players={data?.players ?? []}
          value={aQuery || (data?.players.find((player) => player.id === a)?.name ?? "")}
          onChange={setAQuery}
          onSelect={(player) => setA(player.id)}
          placeholder="Search the first player"
          ariaLabel="Search the first player"
        />
        <PlayerSearchField
          players={data?.players ?? []}
          value={bQuery || (data?.players.find((player) => player.id === b)?.name ?? "")}
          onChange={setBQuery}
          onSelect={(player) => setB(player.id)}
          placeholder="Search the second player"
          ariaLabel="Search the second player"
        />
      </div>
      {!data && !loadError && <p className="muted" role="status">Loading player figures…</p>}
      {loadError && <p className="muted" role="alert">{loadError}</p>}
      {left && right && data && (
        <div className="comparegrid">
          <section className="card" style={{ gridColumn: "1 / -1" }}>
            <h2 style={{ marginTop: 0 }}>Mirrored percentiles</h2>
            <p className="muted">Each bar is the league percentile. The gap is the rate difference, not a counting total.</p>
            {(data.rateMetrics ?? data.metrics).slice(0, 6).map((metric) => {
              const leftPct = left.percentiles[metric.key];
              const rightPct = right.percentiles[metric.key];
              const leftTier = metricTier(metric.key, left.values[metric.key]);
              const rightTier = metricTier(metric.key, right.values[metric.key]);
              return (
              <div className="mirror-row" key={metric.key}>
                {leftPct == null ? <span className="num">—</span> : <PercentileBadge value={leftPct} metricKey={metric.key} metricValue={left.values[metric.key]} />}
                <div className="leftbar">{leftPct == null ? null : <div className={`fill ${leftTier ?? ""}`} style={{ width: `${leftPct}%` }} />}</div>
                <strong>{sport === "nba" ? <MetricTooltip id={metric.key} label={metric.label} /> : metric.label}</strong>
                <div className="rightbar">{rightPct == null ? null : <div className={`fill ${rightTier ?? ""}`} style={{ width: `${rightPct}%` }} />}</div>
                {rightPct == null ? <span className="num">—</span> : <PercentileBadge value={rightPct} metricKey={metric.key} metricValue={right.values[metric.key]} />}
              </div>
              );
            })}
          </section>
          <section className="card" style={{ gridColumn: "1 / -1" }}>
            <h2 style={{ marginTop: 0 }}>Comparison table</h2>
            <p className="muted">{compareVerdict(left, right)}</p>
            <div className="tablewrap" style={{ marginTop: 18 }}>
            <table className="compare-table">
              <thead>
                <tr><th className="left">Figure</th><th>{left.name}</th><th>{right.name}</th><th>Gap</th></tr>
              </thead>
              <tbody>
                {(sport === "nba" ? (data.rateMetrics ?? data.metrics) : data.metrics)
                  .filter((m) => left.values[m.key] != null || right.values[m.key] != null)
                  .map((m) => {
                  const lv = left.values[m.key];
                  const rv = right.values[m.key];
                  const diff = lv == null || rv == null ? null : lv - rv;
                  const better = diff == null ? 0 : m.higherBetter ? diff : -diff;
                  return (
                    <tr key={m.key}>
                      <td className="left">{sport === "nba" ? <MetricTooltip id={m.key} label={m.label} /> : m.label}</td>
                      <td className="stat">{showMetric(m, lv)}</td>
                      <td className="stat">{showMetric(m, rv)}</td>
                      <td className={`stat ${diff == null ? "" : better >= 0 ? "diffpos" : "diffneg"}`}>{diff == null ? "—" : gapLabel(m, diff)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
            {(() => {
              const hidden = (sport === "nba" ? (data.rateMetrics ?? data.metrics) : data.metrics)
                .filter((m) => left.values[m.key] == null && right.values[m.key] == null).length;
              return hidden ? <p className="muted">{hidden} tracking figures are not available for either player yet, so they are left out.</p> : null;
            })()}
          </section>
        </div>
      )}
    </main>
  );
}

function compareVerdict(left: { name: string; values: Record<string, number> }, right: { name: string; values: Record<string, number> }): string {
  const leftScore = (left.values.ts ?? 0) + (left.values.pts36 ?? 0) / 100;
  const rightScore = (right.values.ts ?? 0) + (right.values.pts36 ?? 0) / 100;
  if (Math.abs(leftScore - rightScore) < 0.01) return `${left.name} and ${right.name} are close on scoring efficiency and volume.`;
  const leader = leftScore > rightScore ? left.name : right.name;
  return `${leader} leads this comparison on true shooting and scoring volume.`;
}

function gapLabel(metric: MetricDef, diff: number): string {
  const text = showMetric(metric, diff);
  if (!metric.signed && diff > 0) return `+${text}`;
  return text;
}
