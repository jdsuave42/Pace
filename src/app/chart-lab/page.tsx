"use client";

import { useEffect, useMemo, useState } from "react";
import ScatterPlot from "@/components/ScatterPlot";
import { useSport } from "@/components/AppShell";
import type { AnalyticsPayload, MlbRole } from "@/lib/types";
import MetricTooltip from "@/components/MetricTooltip";
import LastUpdated from "@/components/LastUpdated";

export default function ChartLabPage() {
  const [sport] = useSport();
  const [role, setRole] = useState<MlbRole>("hitters");
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [xKey, setXKey] = useState("ts");
  const [yKey, setYKey] = useState("pts36");
  const [team, setTeam] = useState("ALL");

  useEffect(() => {
    const params = new URLSearchParams({ sport });
    if (sport === "mlb") params.set("role", role);
    fetch(`/api/analytics?${params}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        setData(payload);
        const keys = (payload.rateMetrics ?? payload.metrics).map((m) => m.key);
        setXKey(keys.includes("ts") ? "ts" : keys.includes("ops") ? "ops" : keys.includes("era") ? "era" : keys[0]);
        setYKey(keys.includes("pts36") ? "pts36" : keys.includes("woba") ? "woba" : keys.includes("fip") ? "fip" : keys[1] ?? keys[0]);
      });
  }, [sport, role]);

  const teams = useMemo(() => Array.from(new Set(data?.players.map((p) => p.team) ?? [])).sort(), [data]);
  const rows = useMemo(
    () => (data?.players ?? []).filter((p) => team === "ALL" || p.team === team),
    [data, team],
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
          <p>Plot any two rate or efficiency figures on a light almanac canvas, with league-average crosshairs.</p>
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
          <span>{plotted.length} names</span>
          <span>Light canvas · hairline grid · ink tooltip</span>
        </div>
        {data && <ScatterPlot players={rows} metrics={chartMetrics} xKey={xKey} yKey={yKey} />}
      </section>
    </main>
  );
}
