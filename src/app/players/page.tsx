"use client";

import Link from "next/link";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSport } from "@/components/AppShell";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { nbaSeasonLabel } from "@/lib/season";
import { PLAIN_LABELS } from "@/lib/labels";
import { PercentileBadge, PercentileLegend } from "@/components/PercentileBadge";
import MetricTooltip from "@/components/MetricTooltip";
import { initials } from "@/lib/format";
import { namedPlayers } from "@/lib/nba-roster";
import { playerMatchesQuery } from "@/lib/player-search";
import PlayerSearchField from "@/components/PlayerSearchField";
import type { AnalyticsPayload, PlayerRow } from "@/lib/types";
import LastUpdated from "@/components/LastUpdated";

const PCT = new Set(["ts", "efg", "tovPct", "ftr", "tpar"]);
function formatRate(key: string, value: number): string {
  return PCT.has(key) ? `${(value * 100).toFixed(1)}%` : value.toFixed(1);
}

const COLUMNS = ["ts", "efg", "pts36", "ast36", "reb36", "stl36", "blk36", "tovPct", "ftr", "tpar"] as const;

export default function PlayersPage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening Players…</p></main>}>
      <PlayersBoard />
    </Suspense>
  );
}

function PlayersBoard() {
  const [sport] = useSport();
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [live, setLive] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();
  const [loadNote, setLoadNote] = useState("");

  useEffect(() => {
    fetch(`/api/analytics?sport=nba&${seasonQuery}`)
      .then((r) => r.json())
      .then((payload: AnalyticsPayload) => {
        setPlayers(namedPlayers(payload.players ?? []));
        setNote(payload.modeLabel);
        setLive(payload.mode === "live");
        setUpdatedAt(payload.updatedAt);
        setLoadNote(payload.players?.length ? "" : payload.note || "No players loaded.");
      })
      .catch(() => {
        setPlayers([]);
        setLoadNote("The player board could not be loaded. Refresh the page to try again.");
      });
  }, [sport, seasonQuery]);

  const rows = useMemo(() => {
    return players
      .filter((player) => playerMatchesQuery(player, q))
      .sort((a, b) => (b.values.ts ?? 0) - (a.values.ts ?? 0));
  }, [players, q]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Players</h1>
          <p>{nbaSeasonLabel(season)} rate and efficiency board. Open a name for the scouting card. Marks are initials, not photographs.</p>
        </div>
        <div>
          <span className={`statusline ${live ? "live" : "sample"}`}>{note || "Sample Analytics Dataset"}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <div className="toolbar">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <PlayerSearchField
          players={players}
          value={q}
          onChange={setQ}
          onSelect={(player) => setQ(player.name)}
          placeholder="Find a name"
          ariaLabel="Filter the player board"
        />
        <Link className="btn" href="/chart-lab">Plot two rates in Chart Lab</Link>
        <Link className="btn" href="/compare">Compare two players</Link>
      </div>
      {loadNote ? <p className="livenote" role="status">{loadNote}</p> : null}
      <PercentileLegend />
      <section className="panel">
        <div className="tablewrap">
          <table>
            <caption>Shooting, playmaking, rebounding, and shot rates, with league percentiles beside each figure.</caption>
            <thead>
              <tr>
                <th className="left">Player</th>
                <th>Club</th>
                {COLUMNS.map((key) => <th key={key}><MetricTooltip id={key} label={PLAIN_LABELS[key] ?? key} /></th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((player) => (
                <tr key={player.id}>
                  <td className="left">
                    <Link className="who" href={`/player/nba/${player.id}?season=${nbaSeasonLabel(season)}`}>
                      <span className="mono">{initials(player.name)}</span>
                      {player.name}
                    </Link>
                  </td>
                  <td>{player.team}</td>
                  {COLUMNS.map((key) => (
                    <td className="stat" key={key}>
                      {player.values[key] == null ? "—" : formatRate(key, player.values[key])}
                      {player.percentiles[key] != null ? <> <PercentileBadge value={player.percentiles[key]} /></> : null}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
