"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NBA_DESK_SEASON, NBA_LINEUP_FIRST_SEASON, nbaSeasonLabel, nbaSeasonYears, type SeasonSplit } from "@/lib/season";
import MetricTooltip from "@/components/MetricTooltip";
import { LINEUP_METRIC_IDS } from "@/lib/metricGlossary";
import type { LineupCombo, LineupPayload, LineupRates, LineupSide } from "@/lib/nba-lineups";
import { formatLineupDelta, lineupDelta, lineupDeltaTone, lineupReferenceCombo } from "@/lib/lineup-delta";
import { dtovInfluence } from "@/lib/dtov";
import LastUpdated from "@/components/LastUpdated";

const TABS = ["Overview", "Four Factors", "Supporting Cast"] as const;
type Tab = (typeof TABS)[number];

function signed(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

export default function LineupLab() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [data, setData] = useState<LineupPayload | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [drawer, setDrawer] = useState(false);
  const [seasonsOpen, setSeasonsOpen] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [sides, setSides] = useState<Record<string, LineupSide>>({});
  const [minDraft, setMinDraft] = useState(search.get("minmin") ?? "48");
  const [leagueTov, setLeagueTov] = useState(Number.NaN);

  const team = (search.get("team") ?? "DEN").toUpperCase();
  const from = Number((search.get("from") ?? String(NBA_DESK_SEASON)).slice(0, 4)) || NBA_DESK_SEASON;
  const to = Number((search.get("to") ?? String(NBA_DESK_SEASON)).slice(0, 4)) || NBA_DESK_SEASON;
  const split: SeasonSplit = search.get("split") === "ps" ? "ps" : "rs";
  const on = (search.get("on") ?? "").split(",").filter(Boolean);
  const off = (search.get("off") ?? "").split(",").filter(Boolean);
  const playersParam = (search.get("players") ?? "").split(",").filter(Boolean);
  const opponent = search.get("opp") ?? "all";
  const location = search.get("loc") ?? "all";
  const minPoss = search.get("min") ?? "0";
  const garbage = search.get("garbage") ?? "all";
  const leverage = search.get("leverage") ?? "all";
  const luck = search.get("luck") ?? "0";
  const possessions = leverage === "clutch" ? "clutch" : garbage === "exclude" ? "exclude" : "all";

  useEffect(() => {
    document.title = "NBA Lineup Data · Pace & Pitch";
  }, []);

  useEffect(() => {
    const legacy = search.get("wowy");
    if (!legacy || search.get("on-off")) return;
    const params = new URLSearchParams(search.toString());
    params.delete("wowy");
    params.set("on-off", legacy);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }, [pathname, router, search]);

  useEffect(() => {
    const ids = [...new Set([...playersParam, ...on, ...off])].slice(0, 5);
    setPicked(ids);
    const next: Record<string, LineupSide> = {};
    for (const id of ids) next[id] = on.includes(id) ? "on" : off.includes(id) ? "off" : "any";
    setSides(next);
  }, [search]);

  useEffect(() => {
    const params = new URLSearchParams(search.toString());
    if (!params.get("team")) params.set("team", "DEN");
    if (!params.get("from")) params.set("from", nbaSeasonLabel(NBA_DESK_SEASON));
    if (!params.get("to")) params.set("to", nbaSeasonLabel(NBA_DESK_SEASON));
    if (!params.get("split")) params.set("split", "rs");
    let cancelled = false;
    let tries = 0;
    const load = () => {
      fetch(`/api/lineups?${params}&_=${Date.now()}`, { cache: "no-store" })
        .then((response) => response.json())
        .then((payload: LineupPayload) => {
          if (cancelled) return;
          setData(payload);
          const factorsReady = [payload.summary?.oFtr, payload.summary?.dEfg, payload.summary?.dTov, payload.summary?.dOreb, payload.summary?.dFtr].every((value) => typeof value === "number" && Number.isFinite(value));
          if ((payload.playEngine?.status === "warming" || !factorsReady) && tries < 48) {
            tries += 1;
            window.setTimeout(load, 2500);
          }
        })
        .catch(() => {
          if (!cancelled) setData(null);
        });
    };
    load();
    setLeagueTov(Number.NaN);
    fetch(`/api/power?season=${nbaSeasonLabel(to)}`)
      .then((response) => response.json())
      .then((payload: { mode?: string; average?: { tov?: number } }) => {
        if (cancelled) return;
        const tov = payload.mode === "live" ? payload.average?.tov : Number.NaN;
        setLeagueTov(typeof tov === "number" && Number.isFinite(tov) ? tov : Number.NaN);
      })
      .catch(() => {
        if (!cancelled) setLeagueTov(Number.NaN);
      });
    return () => {
      cancelled = true;
    };
  }, [search]);

  useEffect(() => {
    const fromUrl = search.get("minmin") ?? "48";
    setMinDraft((current) => (current === "" && fromUrl === "0" ? "" : fromUrl));
  }, [search]);

  function write(next: Record<string, string>) {
    const params = new URLSearchParams(search.toString());
    params.set("team", next.team || team);
    params.set("from", next.from || nbaSeasonLabel(Math.min(from, to)));
    params.set("to", next.to || nbaSeasonLabel(Math.max(from, to)));
    params.set("split", next.split || split);
    for (const [key, value] of Object.entries(next)) {
      const param = key === "wowy" ? "on-off" : key;
      const blank = !value || (key === "min" && value === "0");
      if (key === "wowy") params.delete("wowy");
      if (blank) params.delete(param);
      else params.set(param, value);
    }
    params.set("team", next.team || team);
    params.set("from", next.from || nbaSeasonLabel(Math.min(from, to)));
    params.set("to", next.to || nbaSeasonLabel(Math.max(from, to)));
    params.set("split", next.split || split);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  useEffect(() => {
    if (search.get("team") && search.get("from") && search.get("to") && search.get("split")) return;
    write({});
  }, [search]);

  function writeSides(nextPicked: string[], nextSides: Record<string, LineupSide>) {
    const onIds = nextPicked.filter((id) => nextSides[id] === "on");
    const offIds = nextPicked.filter((id) => nextSides[id] === "off");
    write({ players: nextPicked.join(","), on: onIds.join(","), off: offIds.join(",") });
  }

  const seasons = useMemo(() => nbaSeasonYears(NBA_LINEUP_FIRST_SEASON, NBA_DESK_SEASON).slice().reverse(), []);

  return (
    <main className="lineup-page">
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>NBA Lineup Data</h1>
          <p>See how a club plays with a group on the floor, then open the deeper filters when you want them.</p>
        </div>
        <div>
          <span className={`statusline ${data?.mode === "live" ? "live" : "sample"}`}>{data?.modeLabel ?? "Lineup data"}</span>
          <LastUpdated at={data?.updatedAt} />
        </div>
      </div>

      <section className="card lineup-filters" aria-label="Lineup filters">
        <label className="season-select">
          <span>Team</span>
          <select aria-label="Team" value={team} onChange={(event) => write({ team: event.target.value, players: "", on: "", off: "" })}>
            {teamOptions().map((row) => (
              <option key={row.abbr} value={row.abbr}>{row.abbr} · {row.name}</option>
            ))}
          </select>
        </label>
        <div className="desk" role="group" aria-label="Regular season or postseason">
          <button type="button" className={split === "rs" ? "on" : ""} aria-pressed={split === "rs"} onClick={() => write({ split: "rs" })}>RS</button>
          <button type="button" className={split === "ps" ? "on" : ""} aria-pressed={split === "ps"} onClick={() => write({ split: "ps" })}>PS</button>
        </div>
        <div className="lineup-presets" role="group" aria-label="Season presets">
          <button type="button" className="chip" onClick={() => write({ from: nbaSeasonLabel(NBA_DESK_SEASON), to: nbaSeasonLabel(NBA_DESK_SEASON) })}>This Season</button>
          <button type="button" className="chip" onClick={() => write({ from: nbaSeasonLabel(NBA_DESK_SEASON - 2), to: nbaSeasonLabel(NBA_DESK_SEASON) })}>Last 3</button>
          <button type="button" className="chip" onClick={() => write({ from: nbaSeasonLabel(2020), to: nbaSeasonLabel(NBA_DESK_SEASON) })}>Since 2020</button>
        </div>
        <button type="button" className="btn" aria-expanded={seasonsOpen} onClick={() => setSeasonsOpen((open) => !open)}>
          {seasonsOpen ? "Hide seasons" : "Custom seasons"}
        </button>
        {seasonsOpen && (
          <>
            <label className="season-select">
              <span>From</span>
              <select aria-label="From season" value={Math.min(from, to)} onChange={(event) => write({ from: nbaSeasonLabel(Number(event.target.value)) })}>
                {seasons.map((season) => <option key={season} value={season}>{nbaSeasonLabel(season)}</option>)}
              </select>
            </label>
            <label className="season-select">
              <span>To</span>
              <select aria-label="To season" value={Math.max(from, to)} onChange={(event) => write({ to: nbaSeasonLabel(Number(event.target.value)) })}>
                {seasons.map((season) => <option key={season} value={season}>{nbaSeasonLabel(season)}</option>)}
              </select>
            </label>
          </>
        )}
      </section>

      <div className="lineup-combination">
      <button type="button" className="btn lineup-drawer-toggle" aria-expanded={builderOpen} onClick={() => setBuilderOpen((open) => !open)}>
        {builderOpen ? "Hide lineup combination" : "Lineup combination"}
      </button>
      {builderOpen && (
      <section className="card lineup-builder" aria-label="Lineup combination builder">
        <div className="lineup-builder-head">
          <h2>Lineup combination</h2>
          <p className="muted">Add up to 5 players. Each name can be on, off, or left as any.</p>
        </div>
        <div className="lineup-roster">
          {(data?.roster ?? []).filter((player) => /[A-Za-z]/.test(player.name) && !/^player\s*#?\d+$/i.test(player.name.trim())).map((player) => {
            const active = picked.includes(player.id);
            return (
              <button
                key={player.id}
                type="button"
                className={`chip ${active ? "on" : ""}`}
                aria-pressed={active}
                disabled={!active && picked.length >= 5}
                onClick={() => {
                  const nextPicked = active ? picked.filter((id) => id !== player.id) : [...picked, player.id];
                  const nextSides = { ...sides };
                  if (active) delete nextSides[player.id];
                  else nextSides[player.id] = "any";
                  setPicked(nextPicked);
                  setSides(nextSides);
                  writeSides(nextPicked, nextSides);
                }}
              >
                {player.name}
              </button>
            );
          })}
        </div>
        {picked.length > 0 && (
          <div className="lineup-sides">
            {picked.map((id) => {
              const player = data?.roster.find((row) => row.id === id);
              const side = sides[id] ?? "any";
              return (
                <div key={id} className="lineup-side-row">
                  <span>{player?.name ?? id}</span>
                  <div className="desk" role="group" aria-label={`${player?.name ?? "Player"} on, off, or any`}>
                    {(["on", "off", "any"] as LineupSide[]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        className={side === option ? "on" : ""}
                        aria-pressed={side === option}
                        onClick={() => {
                          const nextSides = { ...sides, [id]: option };
                          setSides(nextSides);
                          writeSides(picked, nextSides);
                        }}
                      >
                        {option.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}
      </div>

      <div className="lineup-secondary">
      <button type="button" className="btn lineup-drawer-toggle" aria-expanded={drawer} onClick={() => setDrawer((open) => !open)}>
        {drawer ? "Hide situational filters" : "Situational filters"}
      </button>
      {drawer && (
        <section className="card lineup-drawer" aria-label="Situational filters">
          <label className="season-select">
            <span>Opponent tier</span>
            <select aria-label="Opponent tier" value={opponent} onChange={(event) => write({ opp: event.target.value === "all" ? "" : event.target.value })}>
              <option value="all">All</option>
              <option value="top">Top-10</option>
              <option value="middle">Middle</option>
              <option value="bottom">Bottom-10</option>
            </select>
          </label>
          <label className="season-select">
            <span>Location</span>
            <select aria-label="Location" value={location} onChange={(event) => write({ loc: event.target.value === "all" ? "" : event.target.value })}>
              <option value="all">All</option>
              <option value="home">Home</option>
              <option value="away">Away</option>
            </select>
          </label>
          <label className="season-select">
            <span>Min possessions</span>
            <input aria-label="Minimum possessions" type="number" min={0} value={minPoss} onChange={(event) => write({ min: event.target.value })} />
          </label>
          <label className="season-select">
            <span><MetricTooltip id="lineupLeverage" label="Possessions" /></span>
            <select
              aria-label="Possession filter"
              value={possessions}
              onChange={(event) => {
                const value = event.target.value;
                if (value === "exclude") write({ garbage: "exclude", leverage: "" });
                else if (value === "clutch") write({ garbage: "", leverage: "clutch" });
                else write({ garbage: "", leverage: "" });
              }}
            >
              <option value="all">All possessions</option>
              <option value="exclude">Exclude garbage time</option>
              <option value="clutch">Clutch / high-leverage</option>
            </select>
          </label>
          <label className="season-select lineup-luck">
            <span><MetricTooltip id="lineupLuck" label="Shooting-luck adjustment" /> {luck}%</span>
            <input
              aria-label="Shooting-luck adjustment"
              type="range"
              min={0}
              max={100}
              step={5}
              value={luck}
              onChange={(event) => write({ luck: event.target.value === "0" ? "" : event.target.value })}
            />
          </label>
        </section>
      )}
      </div>

      {!data && <p className="muted">Reading the lineup book…</p>}

      {data?.empty && (
        <section className="card empty-split" role="status">
          <h2>No postseason line</h2>
          <p>{data.emptyReason} Regular-season figures are not filled in as a substitute.</p>
        </section>
      )}

      {data && !data.empty && (
        <div className="lineup-results">
          <section className="card lineup-takeaway">
            <p className="kicker">{data.teamName} · {data.split === "ps" ? "Postseason" : "Regular season"}</p>
            <h2>What this group did</h2>
            <p>{data.takeaway || "This combination is under the possession floor, so the rates stay blank."}</p>
            {data.summary && <RateChips rates={data.summary} />}
          </section>

          <div className="desk lineup-tabs" role="tablist" aria-label="Metric views">
            {TABS.map((name) => (
              <button key={name} type="button" role="tab" aria-selected={tab === name} className={tab === name ? "on" : ""} onClick={() => setTab(name)}>{name}</button>
            ))}
          </div>

          {data.playEngine && data.playEngine.gamesNeeded > data.playEngine.gamesParsed && (
            <p className="muted" role="status">Warming play-by-play cache: {data.playEngine.gamesParsed}/{data.playEngine.gamesNeeded} games parsed…</p>
          )}

          {tab !== "Supporting Cast" ? (
            <div className="tablewrap panel">
              <table>
                <caption>Lineup combinations. Select a row to update the summary.</caption>
                <thead>
                  <tr>
                    <th className="left">Combination</th>
                    {columns(tab, data).map((column) => (
                      <th key={column.key}>
                        <MetricTooltip id={column.key === "dtov" ? "lineupDtovInfluence" : (LINEUP_METRIC_IDS[column.key] ?? column.key)} label={column.label} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.combos.map((combo) => (
                    <ComboRow
                      key={combo.id}
                      combo={combo}
                      tab={tab}
                      data={data}
                      reference={lineupReferenceCombo(data.combos)}
                      leagueTov={leagueTov}
                      active={sameCombo(combo, on, off)}
                      onSelect={() => {
                        const nextPicked = [...combo.on, ...combo.off];
                        const nextSides: Record<string, LineupSide> = {};
                        for (const id of combo.on) nextSides[id] = "on";
                        for (const id of combo.off) nextSides[id] = "off";
                        if (combo.id === "club") {
                          write({ on: "", off: "" });
                          return;
                        }
                        const kept = picked.length ? picked : nextPicked;
                        setPicked(kept);
                        setSides(nextSides);
                        write({ players: kept.join(","), on: combo.on.join(","), off: combo.off.join(",") });
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="tablewrap panel">
              <table>
                <caption>Teammates most often on the floor with this group. Teammate Support is the net rating of the shared possessions.</caption>
                <thead>
                  <tr>
                    <th className="left">Teammate</th>
                    <th><MetricTooltip id="lineupTime" label="% of Time" /></th>
                    <th><MetricTooltip id="lineupSupport" label="Teammate Support" /></th>
                  </tr>
                </thead>
                <tbody>
                  {data.teammates.map((row) => (
                    <tr key={row.id}>
                      <td className="left">{row.name}</td>
                      <td className="stat">{row.timePct.toFixed(1)}%</td>
                      <td className="stat">{signed(row.support)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <section className="card">
            <h2><MetricTooltip id="on-off" label="On/Offs" /></h2>
            <p className="muted">Pick one player and compare the club’s net, offense, and defense rating with that player on the floor and off it.</p>
            <label className="season-select">
              <span>Player</span>
              <select aria-label="On/Offs player" value={data.wowy?.id ?? ""} onChange={(event) => write({ "on-off": event.target.value })}>
                <option value="">Choose a player</option>
                {data.roster.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
              </select>
            </label>
            {data.wowy?.on && data.wowy.off && (
              <div className="hub-split">
                <div>
                  <h3>With {data.wowy.name}</h3>
                  <p className="onoff-line"><MetricTooltip id="lineupNet" label="Net" /> {signed(data.wowy.on.net)} · <MetricTooltip id="lineupOff" label="Offense" /> {data.wowy.on.off.toFixed(1)} · <MetricTooltip id="lineupDef" label="Defense" /> {data.wowy.on.def.toFixed(1)}</p>
                </div>
                <div>
                  <h3>Without {data.wowy.name}</h3>
                  <p className="onoff-line">
                    <MetricTooltip id="lineupNet" label="Net" /> {signed(data.wowy.off.net)} <LineupDelta metric="net" value={data.wowy.off.net} reference={data.wowy.on.net} />
                    {" · "}
                    <MetricTooltip id="lineupOff" label="Offense" /> {data.wowy.off.off.toFixed(1)} <LineupDelta metric="off" value={data.wowy.off.off} reference={data.wowy.on.off} />
                    {" · "}
                    <MetricTooltip id="lineupDef" label="Defense" /> {data.wowy.off.def.toFixed(1)} <LineupDelta metric="def" value={data.wowy.off.def} reference={data.wowy.on.def} />
                  </p>
                </div>
              </div>
            )}
            {data.mode === "live" && data.sixFactors && (
              <div className="tablewrap">
                <table>
                  <caption>Six-factor on/off gaps for {data.sixFactors.name}. The gap is the on-floor rate minus the off-floor rate.</caption>
                  <thead>
                    <tr>
                      <th className="left">Channel</th>
                      <th>On</th>
                      <th>Off</th>
                      <th>Gap</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.sixFactors.channels.map((channel) => (
                      <tr key={channel.id}>
                        <td className="left"><MetricTooltip id={SIX_IDS[channel.id]} label={SIX_LABELS[channel.id]} /></td>
                        <td className="stat">{pctOrDash(channel.on)}</td>
                        <td className="stat">{pctOrDash(channel.off)}</td>
                        <td className="stat">{Number.isFinite(channel.gap) ? signed(channel.gap) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {data.mode !== "live" && <p className="muted">Six-factor on/offs and ridge RAPM stay blank in sample mode. They are computed only from live BALLDONTLIE stints.</p>}
          </section>
          {data.mode === "live" && data.rapm && (
            <section className="panel">
              <div className="section-label"><span><MetricTooltip id="lineupRapm" label="RAPM" /></span><span>{data.rapm.opponentAdjusted ? "Opponent-adjusted" : "Teammate-adjusted"}</span></div>
              <div className="tablewrap">
                <table>
                  <caption>Ridge RAPM for this club, in points per 100 possessions. Lambda is {data.rapm.lambda}.</caption>
                  <thead>
                    <tr>
                      <th className="left">Player</th>
                      <th><MetricTooltip id="lineupRapm" label="RAPM" /></th>
                      <th><MetricTooltip id="lineupPoss" label="POSS" /></th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.rapm.rows.map((row) => (
                      <tr key={row.id}>
                        <td className="left">{row.name}</td>
                        <td className="stat">{signed(row.rapm)}</td>
                        <td className="stat">{row.poss}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
          <section className="panel">
            <div className="section-label"><span>Top Lineups (48+ MIN / 80+ POSS)</span><span>Shared minutes</span></div>
            <div className="query-chips" aria-label="Top lineup presets">
              <button type="button" className="chip" onClick={() => write({ size: "5", order: "best", minmin: "48", min: "80" })}>Starting 5</button>
              <button type="button" className="chip" onClick={() => write({ order: "best" })}>Best Net</button>
              <button type="button" className="chip" onClick={() => write({ order: "worst" })}>Worst Net</button>
            </div>
            <div className="toolbar">
              <label className="season-select">
                <span>Lineup size</span>
                <select aria-label="Lineup size" value={search.get("size") ?? "5"} onChange={(event) => write({ size: event.target.value })}>
                  <option value="2">2-man</option>
                  <option value="3">3-man</option>
                  <option value="4">4-man</option>
                  <option value="5">5-man</option>
                </select>
              </label>
              <label className="season-select">
                <span>Minimum minutes</span>
                <input
                  aria-label="Minimum minutes"
                  type="number"
                  min={0}
                  value={minDraft}
                  onChange={(event) => {
                    const raw = event.target.value;
                    if (raw === "") {
                      setMinDraft("");
                      write({ minmin: "0" });
                      return;
                    }
                    const next = String(Math.max(0, Number(raw) || 0));
                    setMinDraft(next);
                    write({ minmin: next });
                  }}
                  onBlur={() => {
                    if (minDraft === "") {
                      setMinDraft("0");
                      write({ minmin: "0" });
                    }
                  }}
                />
              </label>
            </div>
            {data.playEngine && data.playEngine.gamesNeeded > data.playEngine.gamesParsed && (
              <p className="muted" role="status">Warming play-by-play cache: {data.playEngine.gamesParsed}/{data.playEngine.gamesNeeded} games parsed…</p>
            )}
            <p className="muted top-lineups-hint">Swipe sideways to compare every metric beside the lineup name.</p>
            <div className="tablewrap top-lineups">
              <table>
                <caption>Top lineups by net rating. Groups need at least 48 shared minutes and 80 possessions. Sample is the total minutes that lineup shared on the floor.</caption>
                <thead>
                  <tr>
                    <th className="left">Lineup</th>
                    {TOP_LINEUP_COLUMNS.map((column) => (
                      <th key={column.key}>
                        <MetricTooltip id={column.id} label={column.label} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.topLineups.length === 0 && (
                    <tr><td className="left" colSpan={TOP_LINEUP_COLUMNS.length + 1}>No lineups meet this minute floor.</td></tr>
                  )}
                  {data.topLineups.map((row) => (
                    <tr key={row.names.join("-")}>
                      <td className="left">{row.names.join(" · ")}</td>
                      {TOP_LINEUP_COLUMNS.map((column) => (
                        <td className="stat" key={column.key}>
                          {column.key === "min" ? row.rates.min.toFixed(1) : formatSignedRate(columnValue(row.rates, column.key, leagueTov), column)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="muted">{data.note}</p>
        </div>
      )}
    </main>
  );
}

function teamOptions(): Array<{ abbr: string; name: string }> {
  return [
    ["ATL", "Atlanta Hawks"], ["BOS", "Boston Celtics"], ["BKN", "Brooklyn Nets"], ["CHA", "Charlotte Hornets"],
    ["CHI", "Chicago Bulls"], ["CLE", "Cleveland Cavaliers"], ["DAL", "Dallas Mavericks"], ["DEN", "Denver Nuggets"],
    ["DET", "Detroit Pistons"], ["GSW", "Golden State Warriors"], ["HOU", "Houston Rockets"], ["IND", "Indiana Pacers"],
    ["LAC", "LA Clippers"], ["LAL", "Los Angeles Lakers"], ["MEM", "Memphis Grizzlies"], ["MIA", "Miami Heat"],
    ["MIL", "Milwaukee Bucks"], ["MIN", "Minnesota Timberwolves"], ["NOP", "New Orleans Pelicans"], ["NYK", "New York Knicks"],
    ["OKC", "Oklahoma City Thunder"], ["ORL", "Orlando Magic"], ["PHI", "Philadelphia 76ers"], ["PHX", "Phoenix Suns"],
    ["POR", "Portland Trail Blazers"], ["SAC", "Sacramento Kings"], ["SAS", "San Antonio Spurs"], ["TOR", "Toronto Raptors"],
    ["UTA", "Utah Jazz"], ["WAS", "Washington Wizards"],
  ].map(([abbr, name]) => ({ abbr, name }));
}

function sameCombo(combo: LineupCombo, on: string[], off: string[]): boolean {
  if (combo.id === "club") return on.length === 0 && off.length === 0;
  return combo.on.slice().sort().join(",") === on.slice().sort().join(",") && combo.off.slice().sort().join(",") === off.slice().sort().join(",");
}

type LineupColumnKey = keyof LineupRates | "dtov";

function columns(tab: Tab, data?: LineupPayload | null): Array<{ key: LineupColumnKey; label: string; signed?: boolean; pct?: boolean }> {
  if (tab === "Four Factors") {
    const rows: Array<{ key: LineupColumnKey; label: string; signed?: boolean; pct?: boolean }> = [
      { key: "oEfg", label: "OFF eFG%", pct: true },
      { key: "oTov", label: "OFF TOV%", pct: true },
      { key: "oOreb", label: "OFF OREB%", pct: true },
      { key: "oFtr", label: "OFF FTR", pct: true },
      { key: "dEfg", label: "DEF eFG%", pct: true },
      { key: "dTov", label: "DEF TOV%", pct: true },
      { key: "dtov", label: "dTOV", signed: true },
      { key: "dOreb", label: "DEF DREB%", pct: true },
      { key: "dFtr", label: "DEF FTR", pct: true },
    ];
    const computed = new Set(data?.playEngine?.computed ?? []);
    if (data?.mode !== "live" || computed.has("PASSTOV%")) rows.push({ key: "passTov", label: "PASSTOV%", pct: true });
    if (data?.mode === "live" && computed.has("sTOV%")) rows.push({ key: "sTov", label: "sTOV%", pct: true });
    if (data?.mode === "live" && computed.has("Offensive Fouls Drawn")) rows.push({ key: "ofd", label: "Off. Fouls Drawn" });
    if (data?.mode === "live" && computed.has("OwnMiss%")) rows.push({ key: "ownMiss", label: "OwnMiss%", pct: true });
    if (data?.mode === "live" && computed.has("TeamMiss%")) rows.push({ key: "teamMiss", label: "TeamMiss%", pct: true });
    if (data?.mode !== "live") return rows.filter((row) => row.key !== "passTov");
    return rows;
  }
  return [
    { key: "poss", label: "POSS" },
    { key: "min", label: "MIN" },
    { key: "net", label: "NET RTG", signed: true },
    { key: "off", label: "OFF RTG" },
    { key: "def", label: "DEF RTG" },
    { key: "pace", label: "PACE" },
    { key: "ts", label: "TS%", pct: true },
    { key: "efg", label: "eFG%", pct: true },
    { key: "netSwing", label: "NET SWING", signed: true },
  ];
}

const TOP_LINEUP_COLUMNS: Array<{ key: LineupColumnKey; label: string; id: string; signed?: boolean; pct?: boolean }> = [
  { key: "min", label: "Sample", id: "lineupSample" },
  { key: "poss", label: "POSS", id: "lineupPoss" },
  { key: "off", label: "ORTG", id: "lineupOff" },
  { key: "def", label: "DRTG", id: "lineupDef" },
  { key: "net", label: "NET", id: "lineupNet", signed: true },
  { key: "ts", label: "TS%", id: "lineupTs", pct: true },
  { key: "efg", label: "eFG%", id: "lineupEfg", pct: true },
  { key: "oEfg", label: "OFF eFG%", id: "lineupOefg", pct: true },
  { key: "oTov", label: "OFF TOV%", id: "lineupOtov", pct: true },
  { key: "oOreb", label: "OFF OREB%", id: "lineupOoreb", pct: true },
  { key: "oFtr", label: "OFF FTR", id: "lineupOftr", pct: true },
  { key: "dEfg", label: "DEF eFG%", id: "lineupDefg", pct: true },
  { key: "dTov", label: "DEF TOV%", id: "lineupDtov", pct: true },
  { key: "dtov", label: "dTOV", id: "lineupDtovInfluence", signed: true },
  { key: "dOreb", label: "DEF DREB%", id: "lineupDoreb", pct: true },
  { key: "dFtr", label: "DEF FTR", id: "lineupDftr", pct: true },
];

const DELTA_KEYS = new Set(["net", "off", "def", "pace", "ts", "efg", "oEfg", "oTov", "oOreb", "oFtr", "dEfg", "dTov", "dtov", "dOreb", "dFtr", "passTov", "sTov", "ofd", "ownMiss", "teamMiss"]);

const SIX_IDS: Record<string, string> = {
  oTs: "lineupOts",
  oTov: "lineupOtovGap",
  oReb: "lineupOrebGap",
  dTs: "lineupDts",
  dTov: "lineupDtovGap",
  dReb: "lineupDrebGap",
};

const SIX_LABELS: Record<string, string> = {
  oTs: "oTS",
  oTov: "oTOV",
  oReb: "oREB",
  dTs: "dTS",
  dTov: "dTOV",
  dReb: "dREB",
};

function pctOrDash(value: number): string {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : "—";
}

function columnValue(rates: LineupRates, key: LineupColumnKey, leagueTov: number): number {
  if (key === "dtov") return dtovInfluence(rates.dTov, leagueTov);
  return rates[key];
}

function ComboRow({ combo, tab, data, reference, active, onSelect, leagueTov }: { combo: LineupCombo; tab: Tab; data: LineupPayload; reference: LineupCombo | null; active: boolean; onSelect: () => void; leagueTov: number }) {
  const showDelta = Boolean(reference?.rates && combo.rates && reference.id !== combo.id);
  return (
    <tr className={active ? "lineup-row on" : "lineup-row"} tabIndex={0} aria-selected={active} onClick={onSelect} onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect();
      }
    }}>
      <td className="left">{combo.label}</td>
      {columns(tab, data).map((column) => (
        <td className="stat" key={column.key}>
          {combo.rates ? formatSignedRate(columnValue(combo.rates, column.key, leagueTov), column) : "—"}
          {showDelta && combo.rates && reference?.rates && DELTA_KEYS.has(column.key) ? (
            <LineupDelta metric={column.key} value={columnValue(combo.rates, column.key, leagueTov)} reference={columnValue(reference.rates, column.key, leagueTov)} />
          ) : null}
        </td>
      ))}
    </tr>
  );
}

function LineupDelta({ metric, value, reference }: { metric: string; value: number; reference: number }) {
  const delta = lineupDelta(value, reference);
  if (delta == null) return null;
  return <span className={`delta ${lineupDeltaTone(metric, delta)}`}>({formatLineupDelta(delta)})</span>;
}

function formatRate(value: number, column: { signed?: boolean; pct?: boolean; key: string }): string {
  if (!Number.isFinite(value)) return "—";
  if (column.key === "poss") return String(Math.round(value));
  if (column.signed) return signed(value);
  if (column.pct) return `${value.toFixed(1)}%`;
  return value.toFixed(1);
}

function formatSignedRate(value: number, column: { signed?: boolean; pct?: boolean; key: string }) {
  const text = formatRate(value, column);
  if (column.key !== "dtov" || !Number.isFinite(value)) return text;
  return <span className={`signed ${lineupDeltaTone("dtov", value)}`}>{text}</span>;
}

const CHIP_IDS: Record<string, string> = {
  "NET RTG": "lineupNet",
  "OFF RTG": "lineupOff",
  "DEF RTG": "lineupDef",
  PACE: "lineupPace",
  "eFG%": "lineupEfg",
  POSS: "lineupPoss",
};

function RateChips({ rates }: { rates: LineupRates }) {
  const chips = [
    ["NET RTG", signed(rates.net)],
    ["OFF RTG", Number.isFinite(rates.off) ? rates.off.toFixed(1) : "—"],
    ["DEF RTG", Number.isFinite(rates.def) ? rates.def.toFixed(1) : "—"],
    ["PACE", Number.isFinite(rates.pace) ? rates.pace.toFixed(1) : "—"],
    ["eFG%", Number.isFinite(rates.efg) ? `${rates.efg.toFixed(1)}%` : "—"],
    ["POSS", String(rates.poss)],
  ];
  return (
    <div className="lineup-chips">
      {chips.map(([label, value]) => (
        <div className="callout" key={label}>
          <span><MetricTooltip id={CHIP_IDS[label] ?? label} label={label} /></span>
          <strong>{value}</strong>
        </div>
      ))}
    </div>
  );
}
