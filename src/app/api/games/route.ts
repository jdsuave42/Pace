import { getGames } from "@/lib/balldontlie";
import { etDateStamp } from "@/lib/format";
import { isAllowedScoreDate } from "@/lib/request-guards";
import { SHARED_DATA_CACHE } from "@/lib/http";
import { finishInBackground } from "@/lib/keep-alive";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  finishInBackground();
  const url = new URL(request.url);
  const date = url.searchParams.get("date") ?? etDateStamp();
  if (!isAllowedScoreDate(date)) {
    return Response.json({ error: "date must be a real calendar day within the current score window" }, { status: 400 });
  }
  const payload = await getGames(date);
  return Response.json(payload, { headers: { "cache-control": SHARED_DATA_CACHE } });
}
