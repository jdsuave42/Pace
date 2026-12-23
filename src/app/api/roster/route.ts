import { getRoster, samplePlayers } from "@/lib/balldontlie";
import { goatEnabled } from "@/lib/nba-goat";
import { hasRealPlayerName } from "@/lib/nba-goat-map";
import { liveClubAbbr, loadLiveDesk } from "@/lib/nba-live";
import { onSeasonRoster } from "@/lib/nba-roster";
import { parseTeamId } from "@/lib/request-guards";
import { nbaLatestSeason } from "@/lib/season";
import { isNbaTeamAbbr } from "@/lib/nba-teams";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  finishInBackground();
  const url = new URL(request.url);
  const teamIdRaw = url.searchParams.get("teamId");
  const abbr = (url.searchParams.get("abbr") ?? "").toUpperCase();
  if (abbr && !isNbaTeamAbbr(abbr)) {
    return Response.json({ error: "abbr must be a standard NBA club" }, { status: 400 });
  }
  if (goatEnabled()) {
    let club = abbr;
    if (!club && teamIdRaw != null) {
      const teamId = parseTeamId(teamIdRaw);
      if (teamId == null) {
        return Response.json({ error: "teamId must be an NBA club id" }, { status: 400 });
      }
      club = (await liveClubAbbr(teamId)) ?? "";
    }
    if (club) {
      const desk = await loadLiveDesk(nbaLatestSeason(), "rs");
      const players = (desk?.players ?? [])
        .filter((player) => onSeasonRoster(player, club) && hasRealPlayerName(player.name))
        .map((player) => ({ id: player.id, name: player.name, pos: player.pos, team: player.team }));
      return Response.json({
        players,
        live: true,
        note: "Current club comes from this season’s most recent game, then season averages, then the active roster.",
      });
    }
  }
  if (teamIdRaw != null) {
    const teamId = parseTeamId(teamIdRaw);
    if (teamId == null) {
      return Response.json({ error: "teamId must be an NBA club id" }, { status: 400 });
    }
    const live = await getRoster(teamId);
    if (live.live) return Response.json(live);
  }

  const players = samplePlayers()
    .filter((p) => !abbr || p.team === abbr)
    .map((p) => ({ id: p.id, name: p.name, pos: p.pos, sample: true }));
  return Response.json({
    players,
    live: false,
    note: "Sample roster names for this team. Live rosters load after a BALLDONTLIE key is configured.",
  });
}
