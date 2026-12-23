import { getGames } from "@/lib/balldontlie";
import { etDateStamp } from "@/lib/format";
import { isAllowedScoreDate } from "@/lib/request-guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const date = url.searchParams.get("date") ?? etDateStamp();
  if (!isAllowedScoreDate(date)) {
    return Response.json({ error: "date must be a real calendar day within the current score window" }, { status: 400 });
  }
  const payload = await getGames(date);
  return Response.json(payload);
}
