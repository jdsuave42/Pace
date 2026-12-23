"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { NBA_DESK_SEASON, NBA_LINEUP_FIRST_SEASON, nbaSeasonLabel, nbaSeasonYears, type SeasonSplit } from "@/lib/season";
import MetricTooltip from "@/components/MetricTooltip";
import { LINEUP_METRIC_IDS } from "@/lib/metricGlossary";
import type { LineupCombo, LineupPayload, LineupRates, LineupSide } from "@/lib/nba-lineups";

const TABS = ["Overview", "Four Factors", "Shot Profile", "Supporting Cast"] as const;
type Tab = (typeof TABS)[number];

function signed(value: number): string {
  return `${value > 0 ? "+" : ""}${value.toFixed(1)}`;
}

export default function LineupLab() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [data, setData] = useState<LineupPayload | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [drawer, setDrawer] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [sides, setSides] = useState<Record<string, LineupSide>>({});
  const [minDraft, setMinDraft] = useState(search.get("minmin") ?? "0");

  const team = (search.get("team") ?? "DEN").toUpperCase();
  const from = Number((search.get("from") ?? String(NBA_DESK_SEASON)).slice(0, 4)) || NBA_DESK_SEASON;
  const to = Number((search.get("to") ?? String(NBA_DESK_SEASON)).slice(0, 4)) || NBA_DESK_SEASON;
  const split: SeasonSplit = search.get("split") === "ps" ? "ps" : "rs";
  const on = (search.get("on") ?? "").split(",").filter(Boolean);
  const off = (search.get("off") ?? "").split(",").filter(Boolean);
  const playersParam = (search.get("players") ?? "").split(",").filter(Boolean);
  const garbage = search.get("garbage") ?? "all";
  const leverage = search.get("leverage") ?? "all";
  const opponent = search.get("opp") ?? "all";
  const location = search.get("loc") ?? "all";
  const minPoss = search.get("min") ?? "0";
  const luck = search.get("luck") ?? "0";

  useEffect(() => {
    document.title = "NBA Lineup Data · Pace & Pitch";
  }, []);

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
    fetch(`/api/lineups?${params}`)
      .then((response) => response.json())
      .then((payload: LineupPayload) => setData(payload))
      .catch(() => setData(null));
  }, [search]);

  useEffect(() => {
    const fromUrl = search.get("minmin") ?? "0";
    setMinDraft((current) => (current === "" && fromUrl === "0" ? "" : fromUrl));
  }, [search]);

  function write(next: Record<string, string>) {
    const params = new URLSearchParams(search.toString());
    params.set("team", next.team || team);
    params.set("from", next.from || nbaSeasonLabel(Math.min(from, to)));
    params.set("to", next.to || nbaSeasonLabel(Math.max(from, to)));
    params.set("split", next.split || split);
    for (const [key, value] of Object.entries(next)) {
      const blank = !value || ((key === "luck" || key === "min") && value === "0");
      if (blank) params.delete(key);
      else params.set(key, value);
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
        <span className="statusline sample">Sample Lineup & On/Off Dataset</span>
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
          <button type="button" className="chip" onClick={() => write({ from: nbaSeasonLabel(NBA_LINEUP_FIRST_SEASON), to: nbaSeasonLabel(NBA_DESK_SEASON) })}>Since 2020</button>
        </div>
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
      </section>

      <section className="card lineup-builder" aria-label="Lineup combination builder">
        <div className="lineup-builder-head">
          <h2>Lineup combination</h2>
          <p className="muted">Add up to 5 players. Each name can be on, off, or left as any.</p>
        </div>
        <div className="lineup-roster">
          {(data?.roster ?? []).map((player) => {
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

      <button type="button" className="btn lineup-drawer-toggle" aria-expanded={drawer} onClick={() => setDrawer((open) => !open)}>
        {drawer ? "Hide situational filters" : "Situational filters"}
      </button>
      {drawer && (
        <section className="card lineup-drawer" aria-label="Situational filters">
          <label className="season-select">
            <span>Garbage time</span>
            <select aria-label="Garbage time" value={garbage} onChange={(event) => write({ garbage: event.target.value })}>
              <option value="exclude">Exclude garbage time</option>
              <option value="all">All</option>
              <option value="only">Garbage time only</option>
            </select>
          </label>
          <label className="season-select">
            <span>Leverage</span>
            <select aria-label="Leverage" value={leverage} onChange={(event) => write({ leverage: event.target.value === "all" ? "" : event.target.value })}>
              <option value="all">All</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="clutch">Clutch</option>
            </select>
          </label>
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
          <label className="lineup-luck">
            <span>Opponent 3PT luck adjustment {luck}%</span>
            <input aria-label="Opponent 3PT luck adjustment" type="range" min={0} max={100} value={luck} onChange={(event) => write({ luck: event.target.value })} />
          </label>
        </section>
      )}

      {!data && <p className="muted">Reading the sample lineup book…</p>}

      {data?.empty && (
        <section className="card empty-split" role="status">
          <h2>No postseason line</h2>
          <p>{data.emptyReason} Regular-season figures are not filled in as a substitute.</p>
        </section>
      )}

      {data && !data.empty && (
        <>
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

          {tab !== "Supporting Cast" ? (
            <div className="tablewrap panel">
              <table>
                <caption>Lineup combinations. Select a row to update the summary.</caption>
                <thead>
                  <tr>
                    <th className="left">Combination</th>
                    {columns(tab).map((column) => (
                      <th key={column.key}>
                        <MetricTooltip id={LINEUP_METRIC_IDS[column.key] ?? column.key} label={column.label} />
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
                <caption>Teammates most often on the floor with this group. Teammate Support is Pace & Pitch’s sample net-rating estimate.</caption>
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
            <h2><MetricTooltip id="wowy" label="On/Offs" /></h2>
            <p className="muted">Pick one player and compare the club’s sample net, offense, and defense rating with that player on the floor and off it. Sample stint data.</p>
            <label className="season-select">
              <span>Player</span>
              <select aria-label="On/Offs player" value={data.wowy?.id ?? ""} onChange={(event) => write({ wowy: event.target.value })}>
                <option value="">Choose a player</option>
                {data.roster.map((player) => <option key={player.id} value={player.id}>{player.name}</option>)}
              </select>
            </label>
            {data.wowy?.on && data.wowy.off && (
              <div className="hub-split">
                <div>
                  <h3>With {data.wowy.name}</h3>
                  <p><MetricTooltip id="lineupNet" label="Net" /> {signed(data.wowy.on.net)} · <MetricTooltip id="lineupOff" label="Offense" /> {data.wowy.on.off.toFixed(1)} · <MetricTooltip id="lineupDef" label="Defense" /> {data.wowy.on.def.toFixed(1)}</p>
                </div>
                <div>
                  <h3>Without {data.wowy.name}</h3>
                  <p><MetricTooltip id="lineupNet" label="Net" /> {signed(data.wowy.off.net)} · <MetricTooltip id="lineupOff" label="Offense" /> {data.wowy.off.off.toFixed(1)} · <MetricTooltip id="lineupDef" label="Defense" /> {data.wowy.off.def.toFixed(1)}</p>
                </div>
              </div>
            )}
          </section>
          <section className="panel">
            <div className="section-label"><span>Top lineups</span><span>Sample stint data</span></div>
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
            <div className="tablewrap">
              <table>
                <caption>Top sample lineups by net rating. Sample is the total minutes that lineup shared on the floor.</caption>
                <thead>
                  <tr>
                    <th className="left">Lineup</th>
                    <th><MetricTooltip id="lineupMin" label="MIN" /></th>
                    <th><MetricTooltip id="lineupNet" label="NET RTG" /></th>
                    <th><MetricTooltip id="lineupOff" label="OFF RTG" /></th>
                    <th><MetricTooltip id="lineupDef" label="DEF RTG" /></th>
                    <th><MetricTooltip id="lineupSample" label="Sample" /></th>
                  </tr>
                </thead>
                <tbody>
                  {data.topLineups.length === 0 && (
                    <tr><td className="left" colSpan={6}>No sample lineups meet this minute floor.</td></tr>
                  )}
                  {data.topLineups.map((row) => (
                    <tr key={row.names.join("-")}>
                      <td className="left">{row.names.join(" · ")}</td>
                      <td className="stat">{row.rates.min.toFixed(1)}</td>
                      <td className="stat">{signed(row.rates.net)}</td>
                      <td className="stat">{row.rates.off.toFixed(1)}</td>
                      <td className="stat">{row.rates.def.toFixed(1)}</td>
                      <td className="stat">{row.rates.min.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <p className="muted">{data.note}</p>
        </>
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

function columns(tab: Tab): Array<{ key: keyof LineupRates; label: string; signed?: boolean; pct?: boolean }> {
  if (tab === "Four Factors") {
    return [
      { key: "oEfg", label: "OFF eFG%", pct: true },
      { key: "oTov", label: "OFF TOV%", pct: true },
      { key: "oOreb", label: "OFF OREB%", pct: true },
      { key: "oFtr", label: "OFF FTR", pct: true },
      { key: "dEfg", label: "DEF eFG%", pct: true },
      { key: "dTov", label: "DEF TOV%", pct: true },
      { key: "dOreb", label: "DEF OREB%", pct: true },
      { key: "dFtr", label: "DEF FTR", pct: true },
    ];
  }
  if (tab === "Shot Profile") {
    return [
      { key: "rimFreq", label: "Rim freq", pct: true },
      { key: "rimFg", label: "Rim FG%", pct: true },
      { key: "midFreq", label: "Mid freq", pct: true },
      { key: "midFg", label: "Mid FG%", pct: true },
      { key: "c3Freq", label: "C3 freq", pct: true },
      { key: "c3Fg", label: "C3 FG%", pct: true },
      { key: "ab3Freq", label: "AB3 freq", pct: true },
      { key: "ab3Fg", label: "AB3 FG%", pct: true },
      { key: "oppRimFreq", label: "Opp rim freq", pct: true },
      { key: "oppRimFg", label: "Opp rim FG%", pct: true },
      { key: "oppMidFreq", label: "Opp mid freq", pct: true },
      { key: "oppMidFg", label: "Opp mid FG%", pct: true },
      { key: "oppC3Freq", label: "Opp C3 freq", pct: true },
      { key: "oppC3Fg", label: "Opp C3 FG%", pct: true },
      { key: "oppAb3Freq", label: "Opp AB3 freq", pct: true },
      { key: "oppAb3Fg", label: "Opp AB3 FG%", pct: true },
    ];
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

function ComboRow({ combo, tab, active, onSelect }: { combo: LineupCombo; tab: Tab; active: boolean; onSelect: () => void }) {
  return (
    <tr className={active ? "lineup-row on" : "lineup-row"} tabIndex={0} aria-selected={active} onClick={onSelect} onKeyDown={(event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        onSelect();
      }
    }}>
      <td className="left">{combo.label}</td>
      {columns(tab).map((column) => (
        <td className="stat" key={column.key}>
          {combo.rates ? formatRate(combo.rates[column.key], column) : "—"}
        </td>
      ))}
    </tr>
  );
}

function formatRate(value: number, column: { signed?: boolean; pct?: boolean; key: string }): string {
  if (column.key === "poss") return String(Math.round(value));
  if (column.signed) return signed(value);
  if (column.pct) return `${value.toFixed(1)}%`;
  return value.toFixed(1);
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
    ["OFF RTG", rates.off.toFixed(1)],
    ["DEF RTG", rates.def.toFixed(1)],
    ["PACE", rates.pace.toFixed(1)],
    ["eFG%", `${rates.efg.toFixed(1)}%`],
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
