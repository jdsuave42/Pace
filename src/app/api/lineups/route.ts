import { loadLineups, parseLineupQuery } from "@/lib/nba-lineups";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  finishInBackground();
  const url = new URL(request.url);
  const payload = await loadLineups(parseLineupQuery(url.searchParams));
  return Response.json(payload, {
    headers: { "cache-control": "no-store" },
  });
}
