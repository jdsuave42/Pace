"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NBA_QUERY_FIRST_SEASON, nbaLatestSeason, nbaSeasonLabel, nbaSeasonYears, parseSeason } from "@/lib/season";

export function useNbaSeason(firstSeason = NBA_QUERY_FIRST_SEASON): {
  season: number;
  seasons: number[];
  setSeason: (season: number) => void;
  seasonQuery: string;
} {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const latest = nbaLatestSeason();
  const season = Math.min(latest, Math.max(firstSeason, parseSeason(search.get("season"), latest)));
  const seasons = nbaSeasonYears(firstSeason, latest).slice().reverse();

  function setSeason(next: number) {
    const params = new URLSearchParams(search.toString());
    params.set("season", nbaSeasonLabel(next));
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }

  return { season, seasons, setSeason, seasonQuery: `season=${nbaSeasonLabel(season)}` };
}

export default function SeasonSelect({
  season,
  seasons,
  onSeason,
}: {
  season: number;
  seasons: number[];
  onSeason: (season: number) => void;
}) {
  return (
    <label className="season-select">
      <span>Season</span>
      <select aria-label="Season" value={season} onChange={(event) => onSeason(Number(event.target.value))}>
        {seasons.map((year) => (
          <option key={year} value={year}>{nbaSeasonLabel(year)}</option>
        ))}
      </select>
    </label>
  );
}
