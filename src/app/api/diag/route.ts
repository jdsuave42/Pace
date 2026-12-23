// Temporary test harness. Lives only on the diag branch and is never merged.
// It runs read-only requests against the public API of the live site and returns a short report.
export const dynamic = "force-dynamic";
export const maxDuration = 300;

const BASE = "https://pace-and-pitch.vercel.app";
const TEAMS = ["ATL","BOS","BKN","CHA","CHI","CLE","DAL","DEN","DET","GSW","HOU","IND","LAC","LAL","MEM","MIA","MIL","MIN","NOP","NYK","OKC","ORL","PHI","PHX","POR","SAC","SAS","TOR","UTA","WAS"];
const PROFILE_KEYS = [
  "ts","pts36","efg","ftr","fg3a36","fga36","fta36","ast36","astTo","tovPct","tovEcon","reb36","drbPct","orebPct","stl36","blk36","stocks36",
  "boxOff","boxDef","boxNet","usgPct","astPct","onBall","rts","tpar","fg3Pct","fgPct","ftPct","potAst36","pa1m","lballs36","defl36",
  "dfga36","dfgDiff","rimDfga36","rimDiff","creationFreq","spacingFreq","transitionFreq","finishingFreq","creationRts","spacingRts","transitionRts","finishingRts",
];

type Check = { kind: string; name: string; ms: number; ok: boolean; issues: string[] };

async function timed(path: string): Promise<{ ms: number; status: number; json: any }> {
  const started = Date.now();
  try {
    const response = await fetch(`${BASE}${path}`, { cache: "no-store", signal: AbortSignal.timeout(25_000) });
    const json = await response.json().catch(() => null);
    return { ms: Date.now() - started, status: response.status, json };
  } catch (error) {
    return { ms: Date.now() - started, status: 0, json: { error: String(error) } };
  }
}

async function pool<T>(items: T[], size: number, run: (item: T) => Promise<Check>): Promise<Check[]> {
  const out: Check[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) {
      const item = items[next++];
      out.push(await run(item));
    }
  }));
  return out;
}

function missing(values: Record<string, unknown>, keys: string[]): string[] {
  return keys.filter((key) => values?.[key] == null || (typeof values[key] === "number" && !Number.isFinite(values[key] as number)));
}

export async function GET(request: Request) {
  const only = new URL(request.url).searchParams.get("only");
  const part = Number(new URL(request.url).searchParams.get("part") ?? "0");
  const half = <T,>(list: T[]) => part === 1 ? list.slice(0, Math.ceil(list.length / 2)) : part === 2 ? list.slice(Math.ceil(list.length / 2)) : list;
  const desk = await timed(`/api/analytics?sport=nba&season=2026-27`);
  const players: any[] = desk.json?.players ?? [];
  const deskCoverage: Record<string, number> = {};
  for (const key of PROFILE_KEYS) deskCoverage[key] = Math.round((players.filter((p) => p.values?.[key] != null).length / Math.max(1, players.length)) * 100);
  const regulars = players.filter((p) => (p.values?.min ?? 0) >= 15 && (p.values?.gp ?? 0) >= 5);
  const picks = [...regulars].sort((a, b) => (b.values.min * b.values.gp) - (a.values.min * a.values.gp));
  const step = Math.max(1, Math.floor(picks.length / 40));
  const chosen = picks.filter((_, index) => index % step === 0).slice(0, 40);

  const checks: Check[] = [];
  if (!only || only === "players") {
    checks.push(...await pool(chosen, 4, async (p) => {
      const r = await timed(`/api/nba/player-splits?player=${encodeURIComponent(p.id)}&season=2026-27`);
      const gaps = missing(r.json?.values ?? {}, PROFILE_KEYS);
      const noPct = PROFILE_KEYS.filter((k) => r.json?.values?.[k] != null && r.json?.percentiles?.[k] == null);
      const issues = [];
      if (r.status !== 200) issues.push(`status ${r.status}`);
      if (r.json?.splitsStatus !== "ready") issues.push(`splits ${r.json?.splitsStatus}`);
      if (gaps.length) issues.push(`blank: ${gaps.join(",")}`);
      if (noPct.length) issues.push(`no percentile: ${noPct.join(",")}`);
      return { kind: "player", name: `${p.name} (${p.pos} ${p.team})`, ms: r.ms, ok: issues.length === 0, issues };
    }));
  }
  if (!only || only === "teams") {
    const power = await timed(`/api/power?season=2026-27`);
    const teamsRows: any[] = power.json?.teams ?? [];
    checks.push(...await pool(TEAMS.slice(0, 20), 4, async (abbr) => {
      const row = teamsRows.find((t) => t.abbr === abbr);
      const r = await timed(`/api/roster?abbr=${abbr}`);
      const issues = [];
      if (!row) issues.push("missing from power board");
      else {
        const blank = ["net","off","def","pace","efg","tov","oreb","ftr","rim","glass","dtov"].filter((k) => row[k] == null || !Number.isFinite(row[k]));
        if (blank.length) issues.push(`blank: ${blank.join(",")}`);
      }
      const roster = r.json?.players ?? r.json?.roster ?? [];
      if (r.status !== 200) issues.push(`roster status ${r.status}`);
      if (!Array.isArray(roster) || roster.length < 8) issues.push(`roster size ${Array.isArray(roster) ? roster.length : "?"}`);
      return { kind: "team", name: abbr, ms: r.ms + (abbr === "ATL" ? power.ms : 0), ok: issues.length === 0, issues };
    }));
  }
  if (!only || only === "lineups") {
    const variants = TEAMS.slice(0, 14).map((t) => `team=${t}`).concat([
      "team=BOS&size=2", "team=DEN&size=3", "team=OKC&split=ps", "team=LAL&loc=home", "team=NYK&leverage=clutch", "team=MIL&garbage=exclude",
    ]);
    checks.push(...await pool(half(variants), 5, async (query) => {
      const r = await timed(`/api/lineups?${query}`);
      const j = r.json ?? {};
      const issues = [];
      if (r.status !== 200) issues.push(`status ${r.status}`);
      if (j.mode !== "live") issues.push(`mode ${j.mode}`);
      if (j.empty) issues.push(`empty: ${j.emptyReason}`);
      if (!j.summary) issues.push("no summary");
      if (!(j.topLineups?.length)) issues.push("no top lineups");
      const blankTop = (j.topLineups ?? []).filter((row: any) => ["net","off","def","poss"].some((k) => (row.rates ?? row)[k] == null)).length;
      if (blankTop) issues.push(`${blankTop} top lineups with blank rates`);
      if (j.playEngine && j.playEngine.gamesParsed < j.playEngine.gamesNeeded) issues.push(`play data ${j.playEngine.gamesParsed}/${j.playEngine.gamesNeeded}`);
      return { kind: "lineup", name: query, ms: r.ms, ok: issues.length === 0, issues };
    }));
  }
  if (!only || only === "queries") {
    const queries = [
      "from=2026&to=2026", "from=2025&to=2026", "from=2024&to=2026", "from=2025&to=2025", "from=2024&to=2024", "from=2023&to=2023",
      "from=2022&to=2022", "from=2021&to=2021", "from=2020&to=2020", "from=2019&to=2019", "from=2015&to=2015", "from=2010&to=2010",
      "from=2023&to=2025", "from=2020&to=2025", "from=2025&to=2025&split=ps", "from=2024&to=2024&split=ps", "from=2023&to=2023&split=ps",
      "from=2026&to=2026&split=ps", "from=2018&to=2018", "from=2000&to=2000",
    ];
    checks.push(...await pool(half(queries), 5, async (query) => {
      const r = await timed(`/api/analytics?sport=nba&${query}`);
      const list: any[] = r.json?.players ?? [];
      const issues = [];
      if (r.status !== 200) issues.push(`status ${r.status}`);
      if (!list.length && !query.includes("2026&split=ps")) issues.push("no players");
      const core = ["ts","pts36","ast36","reb36","efg","tpar","ftr"];
      const blankCore = core.filter((k) => list.length && list.filter((p) => p.values?.[k] == null).length > list.length * 0.1);
      if (blankCore.length) issues.push(`core blank for >10%: ${blankCore.join(",")}`);
      const adv = ["boxNet","usgPct","astPct","drbPct","orebPct"];
      const lowAdv = adv.filter((k) => list.length && list.filter((p) => p.values?.[k] != null).length < list.length * 0.5);
      if (lowAdv.length) issues.push(`advanced under half: ${lowAdv.join(",")}`);
      return { kind: "query", name: query, ms: r.ms, ok: issues.length === 0, issues };
    }));
  }
  const bad = checks.filter((c) => !c.ok);
  const byKind: Record<string, { n: number; failed: number; avgMs: number; maxMs: number }> = {};
  for (const c of checks) {
    const k = (byKind[c.kind] ??= { n: 0, failed: 0, avgMs: 0, maxMs: 0 });
    k.n += 1; if (!c.ok) k.failed += 1; k.avgMs += c.ms; k.maxMs = Math.max(k.maxMs, c.ms);
  }
  for (const k of Object.values(byKind)) k.avgMs = Math.round(k.avgMs / Math.max(1, k.n));
  return Response.json({
    desk: { ms: desk.ms, players: players.length, coverageUnder90: Object.fromEntries(Object.entries(deskCoverage).filter(([, v]) => v < 90)) },
    total: checks.length, byKind,
    failures: bad.map((c) => `${c.kind} | ${c.name} | ${c.ms}ms | ${c.issues.join(" ; ")}`.slice(0, 400)),
    slow: checks.filter((c) => c.ms > 3000).map((c) => `${c.kind} ${c.name} ${c.ms}ms`),
  }, { headers: { "cache-control": "no-store" } });
}
