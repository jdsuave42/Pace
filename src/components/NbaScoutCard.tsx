"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import MetricTooltip from "@/components/MetricTooltip";
import ProfileFilters, { EmptySplit } from "@/components/ProfileFilters";
import { BRAND, socialLabel } from "@/lib/brand";
import { showMetric } from "@/lib/display";
import { initials } from "@/lib/format";
import { percentileOrdinal, percentileTier } from "@/lib/percentile";
import { PercentileBadge, PercentileLegend } from "@/components/PercentileBadge";
import type { SeasonSplit } from "@/lib/season";
import type { AnalyticsPayload, MetricDef, PlayerRow } from "@/lib/types";

const IMPACT = ["boxOff", "boxDef", "boxNet"];
const LINEUP = ["oSwing", "dSwing", "netSwing"];
const OFFENSE = ["oTs", "oTov", "oReb"];
const DEFENSE = ["dTs", "dTov", "dReb"];
const SCORING = ["fga36", "rts", "stovPct", "tpar", "fg3Pct", "ftr"];
const GLASS_OFF = ["ownMiss", "teamMiss"];
const PLAYMAKING = ["potAst36", "astEfg", "passTov", "onBall", "pa1m", "rimAst36"];
const CONTESTING = ["dfga36", "dfgDiff", "foulPct", "rimDfga36", "rimDiff"];
const GLASS_DEF = ["drbPct", "lballs36"];
const DPLAY = ["stl36", "offFouls36", "blk36", "stopPct", "rFtov", "defl36"];
const PLAYTYPES = [
  { name: "CREATION", freq: "creationFreq", rts: "creationRts", glossaryId: "creation-playtypes" },
  { name: "SPACING", freq: "spacingFreq", rts: "spacingRts", glossaryId: "spacer" },
  { name: "TRANSITION", freq: "transitionFreq", rts: "transitionRts", glossaryId: "transition" },
  { name: "FINISHING", freq: "finishingFreq", rts: "finishingRts", glossaryId: "play-finishing" },
];

function pctOf(player: PlayerRow, key: string, scope: "league" | "position"): number {
  return scope === "league" ? player.percentiles[key] ?? 0 : player.positionalPercentiles?.[key] ?? 0;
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

  const peers = data.players.filter((row) => row.pos === player.pos && row.appeared !== false).length;
  const appeared = player.appeared !== false;
  const field = data.players.filter((row) => row.appeared !== false);

  function metric(key: string): MetricDef {
    return metrics.get(key) ?? { key, label: key, digits: 1, kind: "num", higherBetter: true };
  }

  return (
    <main className="scout">
      <section className="scout-head card">
        <div className="scout-id">
          <div className="mono scout-badge" aria-hidden="true">{initials(player.name)}</div>
          <div>
            <p className="kicker">{player.pos} · {player.team}</p>
            <h1 className="profile-name">{player.name}</h1>
            <p className="muted">
              {player.teamName}
              {appeared ? <> · <MetricTooltip id="gp" label="GP" /> {player.values.gp ?? 0} · <MetricTooltip id="min" label="MIN" /> {(player.values.min ?? 0).toFixed(1)}</> : null}
              {` · ${data.seasonLabel.replace("Sample ", "")}`}
            </p>
          </div>
        </div>
        <div className="scout-actions">
          <button type="button" className="btn primary" onClick={() => setShare(true)}>Share</button>
          <Link className="btn" href={`/compare?sport=nba&a=${player.id}`}>Compare</Link>
        </div>
      </section>

      <div className="scout-controls" role="toolbar" aria-label="Profile filters">
        <ProfileFilters
          sport="nba"
          seasons={player.seasons ?? [season]}
          season={season}
          split={split}
          onSeason={onSeason}
          onSplit={onSplit}
        />
        <span className="sample-note">Sample data</span>
        {appeared && (
          <div className="desk" role="group" aria-label="Percentile comparison group">
            <button type="button" className={scope === "league" ? "on" : ""} aria-pressed={scope === "league"} onClick={() => setScope("league")}>League %ile</button>
            <button type="button" className={scope === "position" ? "on" : ""} aria-pressed={scope === "position"} onClick={() => setScope("position")}>Positional %ile</button>
          </div>
        )}
        <Link className="scout-pill scout-help" href="/glossary" aria-label="Open the NBA glossary">?</Link>
      </div>
      {!appeared ? (
        <EmptySplit name={player.name} season={season} split={split} sport="nba" />
      ) : (
        <>
      <section className="card scout-panel">
        <h2>Scouting read</h2>
        <p>{player.name} is shooting {showMetric(metric("ts"), player.values.ts ?? 0)} with {showMetric(metric("pts36"), player.values.pts36 ?? 0)} points per 36 minutes and {showMetric(metric("ast36"), player.values.ast36 ?? 0)} assists per 36. The bars below are league or position percentiles for this split.</p>
        <PercentileLegend />
        <div className="scout-row two">
          <PercentGroup title="Scoring" keys={["ts", "pts36", "efg", "ftr"]} metric={metric} player={player} scope={scope} />
          <PercentGroup title="Playmaking" keys={["ast36", "astTo", "tovPct", "tovEcon"]} metric={metric} player={player} scope={scope} />
          <PercentGroup title="Rebounding" keys={["reb36", "drbPct"]} metric={metric} player={player} scope={scope} />
          <PercentGroup title="Defense" keys={["stl36", "blk36", "stocks36"]} metric={metric} player={player} scope={scope} />
        </div>
      </section>
      <section className="card scout-panel">
          <PanelHead title="Six-factor splits" sample />
          <div className="factor-grid">
            {[
              ["efg", "Shot making", showMetric(metric("efg"), player.values.efg ?? 0)],
              ["ballSecurity", "Ball security", `${((player.values.tovEcon ?? (1 - (player.values.tovPct ?? 0))) * 100).toFixed(1)}%`],
              ["ownMiss", "Offensive glass", showMetric(metric("ownMiss"), player.values.ownMiss ?? player.values.teamMiss ?? 0)],
              ["ftr", "Free throws", showMetric(metric("ftr"), player.values.ftr ?? 0)],
              ["rimPressure", "Rim pressure", (50 + (player.values.rimDiff ?? 0) * 100).toFixed(1)],
              ["drbPct", "Defensive glass", showMetric(metric("drbPct"), player.values.drbPct ?? 0)],
            ].map(([id, label, value]) => (
              <div key={id}><span className="muted"><MetricTooltip id={id} label={label} /></span><strong>{value}</strong></div>
            ))}
          </div>
          <PanelHead title="Shot profile" sample />
          <p><MetricTooltip id="tpar" label="Three-point rate" /> {showMetric(metric("tpar"), player.values.tpar ?? 0)}. <MetricTooltip id="rimDiff" label="Rim difference" /> {showMetric(metric("rimDiff"), player.values.rimDiff ?? 0)}. These shot-location figures are sample tracking.</p>
          <PanelHead title="On/off and recent form" sample />
          <p><MetricTooltip id="onOff" label="On/off" /> sample net swing <MetricTooltip id="netSwing" label="NET SWING" /> {showMetric(metric("netSwing"), player.values.netSwing ?? 0)}. Recent form versus the season line is a sample last-games read: <MetricTooltip id="ts" label="shooting efficiency" /> {showMetric(metric("ts"), (player.values.ts ?? 0) + ((player.id.length % 5) - 2) * 0.004)} against a season mark of {showMetric(metric("ts"), player.values.ts ?? 0)}.</p>
        </section>
      <p className="muted scout-scope">
        {scope === "league"
          ? `League percentiles compare this player with all ${field.length} names who appeared in this split.`
          : `Positional percentiles compare this player with the ${peers} listed ${player.pos} names who appeared in this split.`}
        {" "}A higher percentile is the better result, including where a lower raw rate is preferred.
      </p>

      <div className="scout-row two">
        <Panel title="Box impact" sample keys={IMPACT} metric={metric} player={player} scope={scope} />
        <Panel title="Lineup impact" sample keys={LINEUP} metric={metric} player={player} scope={scope} />
      </div>

      <section className="card scout-panel">
        <PanelHead title="Offense vs. defense channels" sample />
        <div className="channel-split">
          <ChannelColumn title="Offense" keys={OFFENSE} metric={metric} player={player} scope={scope} />
          <ChannelColumn title="Defense" keys={DEFENSE} metric={metric} player={player} scope={scope} />
        </div>
      </section>

      <div className="scout-row three">
        <Panel title="Scoring" keys={SCORING} metric={metric} player={player} scope={scope} note="sTOV% is sample" />
        <Panel title="Off. glass" sample keys={GLASS_OFF} metric={metric} player={player} scope={scope} />
        <Panel title="Playmaking" sample keys={PLAYMAKING} metric={metric} player={player} scope={scope} />
      </div>

      <section className="card scout-panel">
        <PanelHead title="Playtype profile" sample />
        <div className="playtype-head" aria-hidden="true">
          <span>FREQ</span>
          <span>Playtype</span>
          <MetricTooltip id="rts" label="rTS%" />
        </div>
        {PLAYTYPES.map((play) => {
          const freq = player.values[play.freq] ?? 0;
          const rts = player.values[play.rts] ?? 0;
          const width = Math.min(50, (Math.abs(rts) / 0.08) * 50);
          const side = Math.abs(rts) < 0.005 ? "neutral" : rts > 0 ? "pos" : "neg";
          return (
            <div
              className="playtype-row"
              key={play.name}
              aria-label={`${play.name} frequency ${showMetric(metric(play.freq), freq)}, relative true shooting ${showMetric(metric(play.rts), rts)}`}
            >
              <div className="freq-track" aria-hidden="true"><i style={{ width: `${Math.max(4, freq * 100)}%` }} /></div>
              <div className="playtype-name">
                <MetricTooltip id={play.freq} label={play.name} />
                <span className="num">{showMetric(metric(play.freq), freq)}</span>
              </div>
              <div className="rts-track" aria-hidden="true">
                <i className={side} style={{ width: `${width}%` }} />
              </div>
              <strong className="num"><MetricTooltip id={play.rts} label={showMetric(metric(play.rts), rts)} /></strong>
            </div>
          );
        })}
      </section>

      <div className="scout-row three">
        <Panel title="Contesting" sample keys={CONTESTING} metric={metric} player={player} scope={scope} />
        <Panel title="Def. glass" sample keys={GLASS_DEF} metric={metric} player={player} scope={scope} />
        <Panel title="D-Playmaking" keys={DPLAY} metric={metric} player={player} scope={scope} note="Sample tracking cells marked" />
      </div>

      <p className="muted scout-note">
        Computed rates such as FGA/36, rTS%, 3PR, 3P%, FTR, STL/36, and BLK/36 come from the player box line.
        Panels marked Sample Tracking & Impact Dataset are illustrative Pace & Pitch figures, not official tracking or lineup data.
      </p>
        </>
      )}

      {share && (
        <div className="modalback" onClick={() => setShare(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="share-title" onClick={(event) => event.stopPropagation()}>
            <div className="share">
              <img className="share-emblem" src="/images/pace-and-pitch-emblem.png" alt="" width={72} height={72} />
              <div className="kicker">Hardwood desk</div>
              <h2 id="share-title">{player.name}</h2>
              <div className="muted">{player.team} · {player.pos} · {data.seasonLabel}</div>
              {!appeared ? (
                <p>No {split === "ps" ? "postseason" : "regular-season"} line for this season.</p>
              ) : (
                <div className="sharegrid">
                  {["boxNet", "rts", "fga36", "potAst36", "rimDiff", "stl36"].map((key) => {
                    const item = metric(key);
                    return (
                      <div key={key}>
                        <div className="muted">{item.label}{item.sample ? " · Sample" : ""}</div>
                        <strong className="num">{showMetric(item, player.values[key] ?? 0)}</strong>
                      </div>
                    );
                  })}
                </div>
              )}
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
            <strong className="num">{showMetric(metric(key), player.values[key] ?? 0)}</strong>
            <div className="pct-track" aria-hidden="true"><i className={percentileTier(pct)} style={{ width: `${Math.max(4, pct)}%` }} /></div>
            <PercentileBadge value={pct} />
          </div>
        );
      })}
    </div>
  );
}

function PanelHead({ title, sample, note }: { title: string; sample?: boolean; note?: string }) {
  return (
    <div className="scout-panel-head">
      <h2>{title}</h2>
      {sample && <span className="sample-badge">Sample Tracking & Impact Dataset</span>}
      {note && <span className="sample-badge">{note}</span>}
    </div>
  );
}

function Panel({
  title,
  sample,
  note,
  keys,
  metric,
  player,
  scope,
}: {
  title: string;
  sample?: boolean;
  note?: string;
  keys: string[];
  metric: (key: string) => MetricDef;
  player: PlayerRow;
  scope: "league" | "position";
}) {
  return (
    <section className="card scout-panel">
      <PanelHead title={title} sample={sample} note={note} />
      <div className="scout-cells">
        {keys.map((key) => (
          <StatCell key={key} metric={metric(key)} player={player} scope={scope} />
        ))}
      </div>
    </section>
  );
}

function ChannelColumn({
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
        const item = metric(key);
        const pct = pctOf(player, key, scope);
        const filled = Math.max(1, Math.round(pct / 20));
        return (
          <div className="channel-row" key={key} aria-label={`${item.label} ${showMetric(item, player.values[key] ?? 0)}, ${percentileOrdinal(pct)} percentile`}>
            <MetricTooltip id={item.key} label={item.label} />
            <strong className="num">{showMetric(item, player.values[key] ?? 0)}</strong>
            <span className="pips" aria-hidden="true">
              {Array.from({ length: 5 }, (_, index) => <i key={index} className={index < filled ? percentileTier(pct) : ""} />)}
            </span>
            <PercentileBadge value={pct} />
          </div>
        );
      })}
    </div>
  );
}

function StatCell({ metric, player, scope }: { metric: MetricDef; player: PlayerRow; scope: "league" | "position" }) {
  const value = player.values[metric.key] ?? 0;
  const pct = pctOf(player, metric.key, scope);
  return (
    <div className="scout-cell">
      <MetricTooltip id={metric.key} label={metric.label} />
      {metric.sample ? <span className="cell-sample">Sample</span> : null}
      <strong className="num">{showMetric(metric, value)}</strong>
      <div className="pct-bar" aria-hidden="true"><i className={percentileTier(pct)} style={{ width: `${pct}%` }} /></div>
      <PercentileBadge value={pct} />
      <span className="visually-hidden">
        {metric.label} {showMetric(metric, value)}, {percentileOrdinal(pct)} {scope === "league" ? "league" : "positional"} percentile
        {metric.sample ? ", sample tracking figure" : ", computed from the box line"}
      </span>
    </div>
  );
}
