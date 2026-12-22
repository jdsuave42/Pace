import { keyConfigured } from "@/lib/balldontlie";
import mlb from "@/data/mlb.json";

export const dynamic = "force-dynamic";

export async function GET() {
  const key = keyConfigured();
  return Response.json({
    nbaMode: key ? "live-capable" : "sample",
    nbaLabel: key ? "BALLDONTLIE key configured" : "Sample Analytics mode",
    keyConfigured: key,
    mlbSeason: mlb.season,
    cache: { gamesTtlSec: 600, directoryTtlSec: 86400, maxUpstreamPerMin: 4 },
  });
}
