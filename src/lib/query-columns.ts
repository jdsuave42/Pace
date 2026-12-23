/** Columns Query Lab must show for the active sort, rules, and minutes floor. */
export function queryResultKeys(sort: string, ruleMetrics: string[], sport: "nba" | "mlb", role: "hitters" | "pitchers" = "hitters"): string[] {
  const extras = sport === "nba" ? ["min", "pts36"] : [role === "pitchers" ? "era" : "ops"];
  const keys = [sort, ...ruleMetrics, ...extras];
  return keys.filter((key, index, all) => key && all.indexOf(key) === index);
}
