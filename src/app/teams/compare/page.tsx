"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { TeamPower } from "@/lib/nba-power";
import MetricTooltip from "@/components/MetricTooltip";
import { TEAM_METRIC_IDS } from "@/lib/metricGlossary";
import LastUpdated from "@/components/LastUpdated";
import SeasonSelect, { useNbaSeason } from "@/components/SeasonSelect";
import { nbaSeasonLabel } from "@/lib/season";

export default function TeamComparePage() {
  return (
    <Suspense fallback={<main><p className="muted">Opening team compare…</p></main>}>
      <TeamCompare />
    </Suspense>
  );
}

function TeamCompare() {
  const search = useSearchParams();
  const router = useRouter();
  const { season, seasons, setSeason, seasonQuery } = useNbaSeason();
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [a, setA] = useState(search.get("a") ?? "DEN");
  const [b, setB] = useState(search.get("b") ?? "OKC");
  const [mode, setMode] = useState<"sample" | "live">("sample");
  const [modeLabel, setModeLabel] = useState("Sample Team Power Ratings");
  const [updatedAt, setUpdatedAt] = useState<string | undefined>();

  useEffect(() => {
    router.replace(`/teams/compare?a=${a}&b=${b}&${seasonQuery}`, { scroll: false });
  }, [a, b, router, seasonQuery]);

  useEffect(() => {
    fetch(`/api/power?${seasonQuery}`).then((r) => r.json()).then((payload: { teams: TeamPower[]; mode?: "sample" | "live"; modeLabel?: string; updatedAt?: string }) => {
      setTeams(payload.teams);
      setMode(payload.mode === "live" ? "live" : "sample");
      setModeLabel(payload.modeLabel ?? "Sample Team Power Ratings");
      setUpdatedAt(payload.updatedAt);
    });
  }, [seasonQuery]);

  const left = teams.find((team) => team.abbr === a);
  const right = teams.find((team) => team.abbr === b);
  const rows = useMemo(() => ([
    ["Net Rating", "net"],
    ["Offense Rating", "off"],
    ["Defense Rating", "def"],
    ["Pace", "pace"],
    ["Shot Making", "efg"],
    ["Turnover Rate", "tov"],
    ["Offensive Glass", "oreb"],
    ["Free-Throw Rate", "ftr"],
  ] as const), []);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Hardwood desk</p>
          <h1>Team vs Team</h1>
          <p>Compare two clubs on {nbaSeasonLabel(season)} power ratings. Lower defense rating and turnover rate are the better marks.</p>
        </div>
        <div>
          <span className={`statusline ${mode === "live" ? "live" : "sample"}`}>{modeLabel}</span>
          <LastUpdated at={updatedAt} />
        </div>
      </div>
      <div className="toolbar">
        <SeasonSelect season={season} seasons={seasons} onSeason={setSeason} />
        <select aria-label="First team" value={a} onChange={(e) => setA(e.target.value)}>
          {teams.map((team) => <option key={team.abbr} value={team.abbr}>{team.abbr} · {team.name}</option>)}
        </select>
        <select aria-label="Second team" value={b} onChange={(e) => setB(e.target.value)}>
          {teams.map((team) => <option key={team.abbr} value={team.abbr}>{team.abbr} · {team.name}</option>)}
        </select>
      </div>
      {left && right && (
        <section className="panel">
          <table>
            <thead>
              <tr><th className="left">Figure</th><th>{left.abbr}</th><th>{right.abbr}</th><th>Gap</th></tr>
            </thead>
            <tbody>
              {rows.map(([label, key]) => {
                const gap = left[key] - right[key];
                return (
                  <tr key={key}>
                    <td className="left"><MetricTooltip id={TEAM_METRIC_IDS[key] ?? key} label={label} /></td>
                    <td className="stat">{Number.isFinite(left[key]) ? left[key].toFixed(1) : "—"} <small className="rank-inline">{left.ranks[key] || "—"}</small></td>
                    <td className="stat">{Number.isFinite(right[key]) ? right[key].toFixed(1) : "—"} <small className="rank-inline">{right.ranks[key] || "—"}</small></td>
                    <td className="stat">{Number.isFinite(gap) ? `${gap > 0 ? "+" : ""}${gap.toFixed(1)}` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
