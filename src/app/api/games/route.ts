import { getGames } from "@/lib/balldontlie";
import { isCalendarDate } from "@/lib/request-guards";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const date = url.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
  if (!isCalendarDate(date)) {
    return Response.json({ error: "date must be a real calendar day in YYYY-MM-DD" }, { status: 400 });
  }
  const payload = await getGames(date);
  return Response.json(payload);
}
