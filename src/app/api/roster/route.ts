import { getRoster, samplePlayers } from "@/lib/balldontlie";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const teamIdRaw = url.searchParams.get("teamId");
  const abbr = (url.searchParams.get("abbr") ?? "").toUpperCase();
  const teamId = teamIdRaw ? Number(teamIdRaw) : NaN;

  if (Number.isInteger(teamId) && teamId > 0) {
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
