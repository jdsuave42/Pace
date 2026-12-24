"use client";

import { fmtPct } from "@/lib/format";
import { nbaRankFloor } from "@/lib/metrics";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import MetricTooltip from "@/components/MetricTooltip";
import ProfileFilters, { EmptySplit } from "@/components/ProfileFilters";
import { NBA_QUERY_FIRST_SEASON, nbaLatestSeason, nbaSeasonYears } from "@/lib/season";
import { BRAND, socialLabel } from "@/lib/brand";
import { showMetric } from "@/lib/display";
import { GitCompare, Share2 } from "lucide-react";
import Monogram from "@/components/Monogram";
import { metricTier, percentileOrdinal } from "@/lib/percentile";
import { PercentileBadge } from "@/components/PercentileBadge";
import type { SeasonSplit } from "@/lib/season";
import type { AnalyticsPayload, MetricDef, PlayerRow } from "@/lib/types";
import LastUpdated from "@/components/LastUpdated";

const ADVANCED = [
  "boxOff", "boxDef", "boxNet", "usgPct", "astPct", "onBall",
  "rts", "tpar", "fg3Pct", "fgPct", "ftPct",
  "potAst36", "pa1m", "drbPct", "lballs36", "defl36",
  "dfga36", "dfgDiff", "rimDfga36", "rimDiff",
];
const CONTESTING = ["dfga36", "dfgDiff", "rimDfga36", "rimDiff"];
const PLAYTYPES = [
  { name: "CREATION", freq: "creationFreq", rts: "creationRts", glossaryId: "creation-playtypes" },
  { name: "SPACING", freq: "spacingFreq", rts: "spacingRts", glossaryId: "spacer" },
  { name: "TRANSITION", freq: "transitionFreq", rts: "transitionRts", glossaryId: "transition" },
  { name: "FINISHING", freq: "finishingFreq", rts: "finishingRts", glossaryId: "play-finishing" },
];

const RING_KEYS = ["ts", "pts36", "ast36", "reb36", "stocks36", "boxNet"];
// When a headline figure is missing for a player, the ring shows the next figure that has a value,
// so the strip never carries a blank ring.
const RING_SPARES = ["efg", "fg3Pct", "ftPct", "fgPct"];

function PercentRing({ label, value, display, pct }: { label: string; value: number | undefined; display: string; pct: number | null }) {
  const size = 92;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const filled = pct == null ? 0 : Math.max(0, Math.min(100, pct)) / 100;
  const tone = pct == null ? "" : pct >= 67 ? "high" : pct >= 34 ? "mid" : "low";
  return (
    <div className={`pring ${tone}`} title={pct == null ? `${label}: no percentile` : `${label}: ${percentileOrdinal(pct)} percentile`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} aria-hidden="true">
        <circle className="pring-track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" strokeDasharray="3 3" />
        <circle
          className="pring-fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference * filled} ${circumference}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <span className="pring-center">
        <b>{pct == null ? "—" : Math.round(pct)}</b>
        <small>%ILE</small>
      </span>
      <span className="pring-label">{label}</span>
      <span className="pring-value">{value == null ? "—" : display}</span>
    </div>
  );
}

/** A play type used on half of a player's possessions fills the frequency bar. */
const FREQ_SCALE = 0.5;

const SHARE_PREFERRED = ["boxNet", "rts", "fga36", "potAst36", "rimDiff", "stl36"];
const SHARE_FALLBACK = ["ts", "pts36", "ast36", "reb36", "fg3Pct", "blk36", "ftr", "tpar"];

function shareKeys(player: PlayerRow): string[] {
  const present = (key: string) => player.values[key] != null && Number.isFinite(player.values[key]);
  const keys = SHARE_PREFERRED.filter(present);
  for (const key of SHARE_FALLBACK) {
    if (keys.length >= 6) break;
    if (!keys.includes(key) && present(key)) keys.push(key);
  }
  return keys.length > 0 ? keys : SHARE_PREFERRED;
}

function pctOf(player: PlayerRow, key: string, scope: "league" | "position"): number | null {
  const value = player.values[key];
  if (value == null || !Number.isFinite(value)) return null;
  const pct = scope === "league" ? player.percentiles[key] : player.positionalPercentiles?.[key];
  return pct == null || !Number.isFinite(pct) ? null : pct;
}

export default function NbaScoutCard({
  data,
  player,
  season,
  split,
  onSeason,
  onSplit,
}: {
  data: AnalyticsPayload;
  player: PlayerRow;
  season: number;
  split: SeasonSplit;
  onSeason: (season: number) => void;
  onSplit: (split: SeasonSplit) => void;
}) {
  const [scope, setScope] = useState<"league" | "position">("league");
  const [share, setShare] = useState(false);
  const metrics = useMemo(() => {
    const map = new Map<string, MetricDef>();
    for (const metric of data.rateMetrics ?? data.profileMetrics ?? []) map.set(metric.key, metric);
    return map;
  }, [data]);

  useEffect(() => {
    if (!share) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [share]);

  const floor = nbaRankFloor(data.players);
  const field = data.players.filter((row) => (row.values.gp ?? 0) >= floor.gp && (row.values.min ?? 0) >= floor.min);
  const peers = field.filter((row) => row.pos === player.pos).length;
  const appeared = player.appeared !== false;
  const live = data.mode === "live";

  async function exportShareCard(mode: "download" | "copy") {
    const card = document.querySelector(".share-card");
    if (!(card instanceof HTMLElement)) return;
    const canvas = document.createElement("canvas");
    const width = 720;
    const height = 900;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#f7f5f0";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#1c1915";
    ctx.font = "600 22px sans-serif";
    ctx.fillText("Pace & Pitch", 48, 64);
    ctx.font = "700 42px serif";
    ctx.fillText(player.name, 48, 130);
    ctx.font = "400 20px sans-serif";
    ctx.fillStyle = "#4f4a42";
    ctx.fillText(`${player.pos} · ${player.team} · ${data.seasonLabel}`, 48, 168);
    shareKeys(player).forEach((key, index) => {
      const item = metric(key);
      const col = index % 2;
      const row = Math.floor(index / 2);
      const x = 48 + col * 320;
      const y = 230 + row * 90;
      ctx.fillStyle = "#4f4a42";
      ctx.font = "400 16px sans-serif";
      ctx.fillText(item.label, x, y);
      ctx.fillStyle = "#1c1915";
      ctx.font = "700 28px sans-serif";
      ctx.fillText(showMetric(item, player.values[key]), x, y + 36);
    });
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) return;
    if (mode === "copy" && navigator.clipboard && "write" in navigator.clipboard) {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return;
    }
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${player.name.replace(/\s+/g, "-").toLowerCase()}-pace-and-pitch.png`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function metric(key: string): MetricDef {
    return metrics.get(key) ?? { key, label: key, digits: 1, kind: "num", higherBetter: true };
  }

  return (
    <main className="scout">
      <section className="scout-head card scout-sticky">
        <div className="scout-id">
          <Monogram name={player.name} team={player.team} size="lg" />
          <div>
            <p className="kicker">{player.pos} · {player.team}</p>
            <h1 className="profile-name">{player.name}</h1>
            <p className="muted">
              {appeared ? <><MetricTooltip id="gp" label="GP" /> {player.values.gp ?? 0} · <MetricTooltip id="min" label="MIN" /> {(player.values.min ?? 0).toFixed(1)}</> : player.teamName}
              {` · ${data.seasonLabel.replace("Sample ", "")}`}
            </p>
          </div>
        </div>
        <div className="scout-controls" role="toolbar" aria-label="Profile filters">
          <ProfileFilters
            sport="nba"
            seasons={nbaSeasonYears(NBA_QUERY_FIRST_SEASON, Math.max(nbaLatestSeason(), ...(player.seasons ?? [season])))}
            season={season}
            split={split}
            onSeason={onSeason}
            onSplit={onSplit}
          />
          <span className="sample-note">{live ? data.modeLabel : "Sample"}</span>
          <LastUpdated at={data.updatedAt} />
          {appeared && (
            <div className="desk" role="group" aria-label="Percentile comparison group">
              <button type="button" className={scope === "league" ? "on" : ""} aria-pressed={scope === "league"} onClick={() => setScope("league")}>League %ile</button>
              <button type="button" className={scope === "position" ? "on" : ""} aria-pressed={scope === "position"} onClick={() => setScope("position")}>Positional %ile</button>
            </div>
          )}
        </div>
        <div className="scout-actions">
          <button type="button" className="btn primary" onClick={() => setShare(true)}><Share2 size={15} aria-hidden="true" /> Share</button>
          <Link className="btn" href={`/compare?sport=nba&a=${player.id}`}><GitCompare size={15} aria-hidden="true" /> Compare</Link>
        </div>
      </section>
      {!appeared ? (
        <EmptySplit name={player.name} season={season} split={split} sport="nba" />
      ) : (
        <>
      <section className="ring-strip" aria-label="Headline percentiles">
        {(() => {
          const filled = RING_KEYS.filter((key) => player.values[key] != null);
          const spares = RING_SPARES.filter((key) => player.values[key] != null && !filled.includes(key) && metrics.has(key));
          return [...filled, ...spares].slice(0, RING_KEYS.length);
        })().map((key) => (
          <PercentRing key={key} label={metric(key).label} value={player.values[key]} display={showMetric(metric(key), player.values[key])} pct={pctOf(player, key, scope)} />
        ))}
      </section>
      <section className="card scout-panel">
        <p className="scout-takeaway">{player.name} is at {showMetric(metric("ts"), player.values.ts)} TS% and {showMetric(metric("pts36"), player.values.pts36)} PTS/36, with {showMetric(metric("ast36"), player.values.ast36)} AST/36.</p>
        <p className="scout-role">{roleLine(player)}</p>
        <div className="scout-row two scout-signature">
          <PercentGroup title="Scoring" keys={["ts", "pts36", "efg", "ftr", "fg3a36", "fga36", "fta36"]} metric={metric} player={player} scope={scope} />
          <PercentGroup title="Playmaking" keys={["ast36", "astTo", "tovPct", "tovEcon"]} metric={metric} player={player} scope={scope} />
          <PercentGroup title="Rebounding" keys={["reb36", "drbPct", "orebPct"]} metric={metric} player={player} scope={scope} />
          <PercentGroup title="Defense" keys={["stl36", "blk36", "stocks36"]} metric={metric} player={player} scope={scope} />
        </div>
      </section>
      <section className="card scout-panel">
          <PanelHead title="Six-factor splits" />
          {player.values.orebPct == null && player.values.drbPct == null && player.values.rimDiff == null ? (
            <p className="muted">Not available for this season.</p>
          ) : (
          <div className="factor-grid">
            {[
              ["efg", "Shot making", showMetric(metric("efg"), player.values.efg)],
              ["ballSecurity", "Ball security", fmtPct(player.values.tovEcon)],
              ["orebPct", "Offensive glass", showMetric(metric("orebPct"), player.values.orebPct)],
              ["ftr", "Free throws", showMetric(metric("ftr"), player.values.ftr)],
              ["rimPressure", "Rim pressure", player.values.rimDiff == null ? (data.splitsStatus === "warming" ? "Loading" : "Not available for this season.") : (50 + player.values.rimDiff * 100).toFixed(1)],
              ["drbPct", "Defensive glass", showMetric(metric("drbPct"), player.values.drbPct)],
            ].map(([id, label, value]) => {
              const tier = id === "rimPressure" ? metricTier("rimDiff", player.values.rimDiff) : null;
              return (
                <div key={id}><span className="muted"><MetricTooltip id={id} label={label} /></span><strong className={tier ? `tier-${tier}` : undefined}>{value}</strong></div>
              );
            })}
          </div>
          )}
          <PanelHead title="On/off" />
          <p>See how {player.team === "—" ? "the club" : player.team} plays with {player.name} on and off the floor in <Link href={`/nba/lineups?team=${player.team}&on-off=${player.id}`}>NBA Lineup Data</Link>.</p>
        </section>
      <p className="muted scout-scope">
        {scope === "league"
          ? `League percentiles compare this player with the ${field.length} names with regular minutes in this split.`
          : `Positional percentiles compare this player with the ${peers} listed ${player.pos} names with regular minutes in this split.`}
        {" "}A higher percentile is the better result, including where a lower raw rate is preferred.
      </p>

      <section className="card scout-panel">
        <PanelHead title="Advanced" />
        {ADVANCED.every((key) => player.values[key] == null || !Number.isFinite(player.values[key])) ? (
          <p className="muted">Not available for this season.</p>
        ) : (
          <div className="scout-advanced">
            {ADVANCED.filter((key) => player.values[key] != null && Number.isFinite(player.values[key])).map((key) => (
              <StatCell key={key} metric={metric(key)} player={player} scope={scope} />
            ))}
          </div>
        )}
      </section>

      <section className="card scout-panel">
        <PanelHead title="Playtype profile" />
        {PLAYTYPES.every((play) => player.values[play.freq] == null && player.values[play.rts] == null) ? (
          data.splitsStatus === "warming"
            ? <div className="split-skeleton" role="status" aria-label="Loading play-type figures"><i /><i /><i /><i /></div>
            : <p className="muted">Not available for this season.</p>
        ) : (
        <>
        <div className="playtype-head" aria-hidden="true">
          <span>FREQ</span>
          <span>Playtype</span>
          <MetricTooltip id="rts" label="rTS%" />
        </div>
        {PLAYTYPES.map((play) => {
          const freq = player.values[play.freq];
          const rts = player.values[play.rts];
          const width = Math.min(50, (Math.abs(rts ?? 0) / 0.08) * 50);
          const side = rts == null || Math.abs(rts) < 0.005 ? "neutral" : rts > 0 ? "pos" : "neg";
          const rtsTier = metricTier(play.rts, rts);
          const freqTier = metricTier(play.freq, freq);
          return (
            <div
              className="playtype-row"
              key={play.name}
              aria-label={`${play.name} frequency ${showMetric(metric(play.freq), freq)}, relative true shooting ${showMetric(metric(play.rts), rts)}`}
            >
              <div className="freq-track" aria-hidden="true">{freq != null ? <i className={freqTier ?? ""} style={{ width: `${Math.max(4, Math.min(100, (freq / FREQ_SCALE) * 100))}%` }} /> : null}</div>
              <div className="playtype-name">
                <MetricTooltip id={play.freq} label={play.name} />
                <span className="num">{freq != null ? showMetric(metric(play.freq), freq) : "Too few plays"}</span>
              </div>
              <div className="rts-track" aria-hidden="true">
                <i className={`${side}${rtsTier ? ` ${rtsTier}` : ""}`} style={{ width: `${width}%` }} />
              </div>
              <strong className="num"><MetricTooltip id={play.rts} label={showMetric(metric(play.rts), rts)} /></strong>
            </div>
          );
        })}
        </>
        )}
      </section>

      {CONTESTING.every((key) => player.values[key] == null) ? (
        <section className="card scout-panel">
          <PanelHead title="Contesting" />
          {data.splitsStatus === "warming"
            ? <div className="split-skeleton" role="status" aria-label="Loading contesting figures"><i /><i /><i /></div>
            : <p className="muted">Not available for this season.</p>}
        </section>
      ) : null}

      <p className="muted scout-note">
        Computed rates such as FGA/36, rTS%, 3PR, 3P%, FTR, STL/36, and BLK/36 come from the player box line.
        {live
          ? " Advanced, tracking, play-type, defense, and hustle figures appear only when BALLDONTLIE GOAT returns them. A dash means that figure is unavailable."
          : " Advanced and tracking figures stay blank until live BALLDONTLIE GOAT data loads. Box rates on this fallback board are computed from the labeled sample counting lines."}
      </p>
        </>
      )}

      {share && (
        <div className="modalback" onClick={() => setShare(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(event) => event.stopPropagation()}>
            <div className="share share-card">
              <img className="share-emblem" src="/images/pace-and-pitch-emblem.png" alt="" width={72} height={72} />
              <Monogram name={player.name} team={player.team} size="lg" />
              <div className="kicker">Pace & Pitch</div>
              <h2 id="share-title">{player.name}</h2>
              <div className="muted">{player.pos} · {player.team} · {data.seasonLabel}</div>
              {!appeared ? (
                <p>No {split === "ps" ? "postseason" : "regular-season"} line for this season.</p>
              ) : (
                <div className="sharegrid">
                  {shareKeys(player).map((key) => {
                    const item = metric(key);
                    return (
                      <div key={key}>
                        <div className="muted">{item.label}</div>
                        <strong className="num">{showMetric(item, player.values[key])}</strong>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="stamp">{BRAND.watermark}</div>
              <div className="muted" style={{ marginTop: 8 }}>{socialLabel()}</div>
            </div>
            <div className="actions">
              <button type="button" className="btn" onClick={() => void exportShareCard("download")}>Download PNG</button>
              <button type="button" className="btn" onClick={() => void exportShareCard("copy")}>Copy Image</button>
              <button type="button" className="btn" onClick={() => setShare(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function roleLine(player: PlayerRow): string {
  const roles = [
    (player.values.ast36 ?? 0) >= 6 ? "Playmaking Hub" : (player.values.pts36 ?? 0) >= 22 ? "Primary Scorer" : (player.values.reb36 ?? 0) >= 10 ? "Glass Anchor" : "Rotation Wing",
    (player.values.ts ?? 0) >= 0.6 ? "Elite Efficiency" : (player.values.ts ?? 0) >= 0.55 ? "Steady Efficiency" : player.values.ts == null ? "No shots yet" : "Developing Efficiency",
  ];
  return roles.join(" · ");
}

function PercentGroup({
  title,
  keys,
  metric,
  player,
  scope,
}: {
  title: string;
  keys: string[];
  metric: (key: string) => MetricDef;
  player: PlayerRow;
  scope: "league" | "position";
}) {
  return (
    <div>
      <h3>{title}</h3>
      {keys.map((key) => {
        const pct = pctOf(player, key, scope);
        return (
          <div className="scout-pct-row" key={key}>
            <MetricTooltip id={key} label={metric(key).label} />
            <strong className="num scout-stat">{showMetric(metric(key), player.values[key])}</strong>
            {pct == null ? <span className="num">—</span> : <PercentileBadge value={pct} metricKey={key} metricValue={player.values[key]} />}
          </div>
        );
      })}
    </div>
  );
}

function PanelHead({ title, note }: { title: string; note?: string }) {
  return (
    <div className="scout-panel-head">
      <h2>{title}</h2>
      {note && <span className="sample-badge">{note}</span>}
    </div>
  );
}

function StatCell({ metric, player, scope }: { metric: MetricDef; player: PlayerRow; scope: "league" | "position" }) {
  const value = player.values[metric.key];
  const pct = pctOf(player, metric.key, scope);
  return (
    <div className="scout-pct-row">
      <MetricTooltip id={metric.key} label={metric.label} />
      <strong className="num scout-stat">{showMetric(metric, value)}</strong>
      {pct == null ? <span className="num">—</span> : <PercentileBadge value={pct} metricKey={metric.key} metricValue={value} />}
      <span className="visually-hidden">
        {metric.label} {showMetric(metric, value)}{pct == null ? ", percentile unavailable" : `, ${percentileOrdinal(pct)} ${scope === "league" ? "league" : "positional"} percentile`}
      </span>
    </div>
  );
}
