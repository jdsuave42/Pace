import { loadAnalytics } from "@/lib/analytics";
import type { MlbRole, Sport } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const sport = url.searchParams.get("sport") === "mlb" ? "mlb" : "nba";
  const role: MlbRole = url.searchParams.get("role") === "pitchers" ? "pitchers" : "hitters";
  const payload = await loadAnalytics(sport as Sport, role);
  return Response.json(payload, {
    headers: { "cache-control": "private, max-age=30" },
  });
}
