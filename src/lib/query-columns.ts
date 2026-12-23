const NBA_DEFAULT_RATES = ["ts", "rts", "pts36", "ast36", "reb36"];

/** Columns Query Lab must show for the active sort, rules, and minutes floor. */
export function queryResultKeys(sort: string, ruleMetrics: string[], sport: "nba" | "mlb", role: "hitters" | "pitchers" = "hitters"): string[] {
  const activeRules = ruleMetrics.filter(Boolean);
  const extras = sport === "nba"
    ? (activeRules.length ? ["min"] : NBA_DEFAULT_RATES)
    : [role === "pitchers" ? "era" : "ops"];
  const keys = [sort, ...activeRules, ...extras];
  return keys.filter((key, index, all) => key && all.indexOf(key) === index);
}
