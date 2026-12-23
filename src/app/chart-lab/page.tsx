"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import ScatterPlot from "@/components/ScatterPlot";
import { useSport } from "@/components/AppShell";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { nbaSeasonLabel } from "@/lib/season";
import type { AnalyticsPayload, MlbRole } from "@/lib/types";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";

export default function ChartLabPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening Chart Lab…</p></main>}>
      <ChartLab />
    </Suspense>
  );
}

function ChartLab() {
  const [sport] = useSport();
  const { season, seasons, setSeason } = useNbaSeason();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [xKey, setXKey] = useState("ts");
  const [yKey, setYKey] = useState("pts36");
  const [team, setTeam] = useState("ALL");
  const [minMinutes, setMinMinutes] = useState("15");
  const [loadError, setLoadError] = useState("");
  const [highlightQuery, setHighlightQuery] = useState("");
  const [highlightIds, setHighlightIds] = useState<string[]>([]);

  useEffect(() => {
    const params = new URLSearchParams({ sport });
    if (sport === "mlb") params.set("role", role);
    if (sport === "nba") params.set("season", nbaSeasonLabel(season));
    setLoadError("");
    fetch(`/api/analytics?${params}`)
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      })
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        const keys = (payload.rateMetrics ?? payload.metrics).map((m) => m.key);
        setXKey(keys.includes("ts") ? "ts" : keys.includes("ops") ? "ops" : keys.includes("era") ? "era" : keys[0]);
        setYKey(keys.includes("pts36") ? "pts36" : keys.includes("woba") ? "woba" : keys.includes("fip") ? "fip" : keys[1] ?? keys[0]);
      })
      .catch(() => setLoadError("The chart data could not be loaded. Refresh the page to try again."));
  }, [sport, role, season]);

  const teams = useMemo(() => Array.from(new Set(data?.players.map((p) => p.team) ?? [])).sort(), [data]);
  const rows = useMemo(
    () => {
      // Tiny samples (a few minutes a night) stretch the axes and bury everyone else.
      const floor = Number(minMinutes);
      const useFloor = sport === "nba" && minMinutes !== "" && Number.isFinite(floor);
      return (data?.players ?? []).filter((p) => (team === "ALL" || p.team === team) && (!useFloor || (p.values.min ?? 0) >= floor));
    },
    [data, team, minMinutes, sport],
  );
  const chartMetrics = data?.rateMetrics ?? data?.metrics ?? [];
  const plotted = rows.filter((player) => Number.isFinite(player.values[xKey]) && Number.isFinite(player.values[yKey]));
  const sampleAxis = data?.mode === "sample" && chartMetrics.some((metric) => metric.sample && (metric.key === xKey || metric.key === yKey));

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Publication graphic</p>
          <h1>Chart Lab</h1>
          <p>Plot any two rate or efficiency figures, with league-average crosshairs and axis ticks.</p>
        </div>
        {data && (
          <div>
            <span className={`statusline ${data.mode === "sample" ? "sample" : "live"}`}>{data.modeLabel}</span>
            <LastUpdated at={data.updatedAt} />
          </div>
        )}
      </div>
      {sampleAxis && <p className="sample-badge">Sample Tracking & Impact Dataset · a selected axis is an illustrative tracking or impact figure</p>}
      <div className="toolbar">
        {sport === "nba" && <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />}
        {sport === "mlb" && (
          <>
            <button type="button" className={`chip ${role === "hitters" ? "on" : ""}`} aria-pressed={role === "hitters"} onClick={() => setRole("hitters")}>Hitters</button>
            <button type="button" className={`chip ${role === "pitchers" ? "on" : ""}`} aria-pressed={role === "pitchers"} onClick={() => setRole("pitchers")}>Pitchers</button>
          </>
        )}
        <select value={team} onChange={(e) => setTeam(e.target.value)} aria-label="Filter chart by club">
          <option value="ALL">All clubs</option>
          {teams.map((t) => <option key={t}>{t}</option>)}
        </select>
        {sport === "nba" && (
          <label className="floor">
            Min minutes
            <input value={minMinutes} onChange={(e) => setMinMinutes(e.target.value)} inputMode="decimal" aria-label="Minimum minutes per game" />
          </label>
        )}
        {data && (
          <>
            <select value={xKey} onChange={(e) => setXKey(e.target.value)} aria-label="Horizontal axis">
              {chartMetrics.map((m) => <option key={m.key} value={m.key}>Across: {m.label}{m.sample && data?.mode === "sample" ? " · Sample" : ""}</option>)}
            </select>
            <select value={yKey} onChange={(e) => setYKey(e.target.value)} aria-label="Vertical axis">
              {chartMetrics.map((m) => <option key={m.key} value={m.key}>Up: {m.label}{m.sample && data?.mode === "sample" ? " · Sample" : ""}</option>)}
            </select>
            {sport === "nba" && (
              <>
                <MetricTooltip id={xKey} label={chartMetrics.find((metric) => metric.key === xKey)?.label ?? xKey} />
                <MetricTooltip id={yKey} label={chartMetrics.find((metric) => metric.key === yKey)?.label ?? yKey} />
              </>
            )}
          </>
        )}
      </div>
      <section className="panel">
        <div className="section-label">
          <span>{data ? `${plotted.length} names` : loadError ? "Not loaded" : "Loading names…"}</span>
          <span>Axis ticks · hairline grid · player tooltip</span>
        </div>
        <div className="toolbar">
          <input
            value={highlightQuery}
            onChange={(event) => setHighlightQuery(event.target.value)}
            placeholder="Highlight up to 5 players"
            aria-label="Highlight players on the chart"
          />
          <button type="button" className="btn" onClick={() => {
            const hit = rows.find((player) => player.name.toLowerCase().includes(highlightQuery.trim().toLowerCase()));
            if (!hit || highlightIds.includes(hit.id) || highlightIds.length >= 5) return;
            setHighlightIds((current) => [...current, hit.id]);
            setHighlightQuery("");
          }}>Highlight</button>
        </div>
        {loadError && <p className="muted" role="alert">{loadError}</p>}
        {data && <ScatterPlot players={rows} metrics={chartMetrics} xKey={xKey} yKey={yKey} highlightIds={highlightIds} />}
        <p><button type="button" className="btn" onClick={() => {
          const svg = document.querySelector(".scatter svg");
          if (!(svg instanceof SVGSVGElement)) return;
          const xml = new XMLSerializer().serializeToString(svg);
          const image = new Image();
          image.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = 860;
            canvas.height = 500;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(image, 0, 0);
            const link = document.createElement("a");
            link.href = canvas.toDataURL("image/png");
            link.download = "chart-lab.png";
            link.click();
          };
          image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
        }}>Download Chart PNG</button></p>
      </section>
    </main>
  );
}
