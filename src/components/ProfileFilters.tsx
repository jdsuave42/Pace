"use client";

import { nbaSeasonLabel, type SeasonSplit } from "@/lib/season";

export default function ProfileFilters({
  sport,
  seasons,
  season,
  split,
  onSeason,
  onSplit,
}: {
  sport: "nba" | "mlb";
  seasons: number[];
  season: number;
  split: SeasonSplit;
  onSeason: (season: number) => void;
  onSplit: (split: SeasonSplit) => void;
}) {
  const ordered = [...seasons].sort((a, b) => b - a);
  return (
    <div className="profile-filters">
      <label className="season-select">
        <span>Season</span>
        <select
          value={season}
          aria-label="Season"
          onChange={(event) => onSeason(Number(event.target.value))}
        >
          {ordered.map((year) => (
            <option key={year} value={year}>
              {sport === "nba" ? nbaSeasonLabel(year) : String(year)}
            </option>
          ))}
        </select>
      </label>
      <div className="desk" role="group" aria-label="Regular season or postseason">
        <button type="button" className={split === "rs" ? "on" : ""} aria-pressed={split === "rs"} onClick={() => onSplit("rs")}>RS</button>
        <button type="button" className={split === "ps" ? "on" : ""} aria-pressed={split === "ps"} onClick={() => onSplit("ps")}>PS</button>
      </div>
    </div>
  );
}

export function EmptySplit({ name, season, split, sport }: { name: string; season: number; split: SeasonSplit; sport: "nba" | "mlb" }) {
  const label = sport === "nba" ? nbaSeasonLabel(season) : String(season);
  const when = split === "ps" ? "postseason" : "regular season";
  return (
    <section className="card empty-split" role="status">
      <h2>No {when} line</h2>
      <p>{name} did not appear in the {when} in {label}. This profile stays empty for that split. Regular-season figures are not filled in as a substitute.</p>
    </section>
  );
}
