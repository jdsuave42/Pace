import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import ts from "typescript";

const root = new URL("..", import.meta.url).pathname;
const out = "/tmp/pp-search-tests";
const files = [
  "src/lib/types.ts",
  "src/lib/season.ts",
  "src/lib/season-desk.test.ts",
  "src/lib/cache.ts",
  "src/lib/cache-queue.test.ts",
  "src/lib/labels.ts",
  "src/lib/query.ts",
  "src/lib/query-season.test.ts",
  "src/lib/nba-search.ts",
  "src/lib/nba-search.test.ts",
  "src/lib/metrics.ts",
  "src/lib/metricGlossary.ts",
  "src/lib/glossary.ts",
  "src/lib/glossaryPage.ts",
  "src/lib/glossary-coverage.test.ts",
  "src/lib/nba-goat-map.ts",
  "src/lib/nba-goat.test.ts",
  "src/lib/player-search.ts",
  "src/lib/player-search.test.ts",
  "src/lib/lineup-delta.ts",
  "src/lib/lineup-delta.test.ts",
  "src/lib/nba-plays.ts",
  "src/lib/nba-rapm.ts",
  "src/lib/nba-play-engine.ts",
  "src/lib/nba-plays.test.ts",
  "src/lib/cache.ts",
  "src/lib/nba-goat.ts",
  "src/lib/nba-goat-map.ts",
  "src/lib/nba-teams.ts",
  "src/lib/season.ts",
  "src/lib/query-eligibility.ts",
  "src/lib/request-guards.ts",
  "src/lib/query-eligibility.test.ts",
  "src/lib/nba-teams.ts",
  "src/lib/nba-roster.ts",
  "src/lib/nba-teams.test.ts",
  "src/lib/query-columns.ts",
  "src/lib/nba-roster.test.ts",
  "src/lib/unknown-player.test.ts",
  "src/lib/percentile.ts",
  "src/lib/percentile.test.ts",
  "src/lib/player-id.ts",
  "src/lib/player-id.test.ts",
  "src/lib/upstash-cache.ts",
  "src/lib/upstash-cache.test.ts",
  "src/lib/dtov.ts",
  "src/lib/board-data.test.ts",
  "src/lib/nba-power.test.ts",
];

mkdirSync(out, { recursive: true });
for (const file of files) {
  const source = readFileSync(join(root, file), "utf8");
  const rewritten = source
    .replace(/from "(\.[^"]+?)(?:\.ts)?"/g, 'from "$1.js"')
    .replace(/from '(\.[^']+?)(?:\.ts)?'/g, "from '$1.js'");
  const result = ts.transpileModule(rewritten, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
    },
    fileName: file,
  });
  const dest = join(out, file.replace(/^src\//, "").replace(/\.ts$/, ".js"));
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, result.outputText);
}
writeFileSync(join(out, "package.json"), JSON.stringify({ type: "module" }));

// Vercel runs these tests during production builds, where the real keys are set. Tests must never
// reach the live cache or BALLDONTLIE: one of them writes a dummy player board.
const env = { ...process.env, PP_ROOT: root };
for (const key of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "BALLDONTLIE_API_KEY"]) delete env[key];

const run = spawnSync(process.execPath, ["--test", join(out, "lib/nba-search.test.js"), join(out, "lib/glossary-coverage.test.js"), join(out, "lib/nba-goat.test.js"), join(out, "lib/query-season.test.js"), join(out, "lib/player-search.test.js"), join(out, "lib/lineup-delta.test.js"), join(out, "lib/query-eligibility.test.js"), join(out, "lib/nba-roster.test.js"), join(out, "lib/nba-teams.test.js"), join(out, "lib/season-desk.test.js"), join(out, "lib/cache-queue.test.js"), join(out, "lib/nba-plays.test.js"), join(out, "lib/unknown-player.test.js"), join(out, "lib/percentile.test.js"), join(out, "lib/nba-power.test.js"), join(out, "lib/player-id.test.js"), join(out, "lib/upstash-cache.test.js"), join(out, "lib/board-data.test.js")], {
  stdio: "inherit",
  env,
});
process.exit(run.status ?? 1);
