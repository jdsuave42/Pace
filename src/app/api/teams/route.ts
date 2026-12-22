import { getTeams } from "@/lib/balldontlie";

export const dynamic = "force-dynamic";

export async function GET() {
  const payload = await getTeams();
  return Response.json(payload);
}
