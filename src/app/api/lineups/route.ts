import { loadLineups, parseLineupQuery } from "@/lib/nba-lineups";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const payload = await loadLineups(parseLineupQuery(url.searchParams));
  return Response.json(payload, {
    headers: { "cache-control": "private, max-age=30" },
  });
}
