import { getTeams } from "@/lib/balldontlie";
import { SHARED_DATA_CACHE } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await getTeams();
  return Response.json(payload, { headers: { "cache-control": SHARED_DATA_CACHE } });
}
