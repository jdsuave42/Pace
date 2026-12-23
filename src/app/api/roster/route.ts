import { getRoster, samplePlayers } from "@/lib/balldontlie";
import { parseTeamId } from "@/lib/request-guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const teamIdRaw = url.searchParams.get("teamId");
  const abbr = (url.searchParams.get("abbr") ?? "").toUpperCase();
  if (abbr && !/^[A-Z]{2,3}$/.test(abbr)) {
    return Response.json({ error: "abbr must be a club abbreviation" }, { status: 400 });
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
