const SUFFIXES = new Set(["jr", "sr", "ii", "iii", "iv", "v"]);

/** Lowercase, strip accents, and fold curly apostrophes so Ja’kobi, Ja'Kobi, and Jakobi compare cleanly. */
export function normalizeSearchText(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B\u2032`´]/g, "'")
    .replace(/[^a-z0-9']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Same fold as normalizeSearchText, with apostrophes, hyphens, and periods removed. */
export function compactSearchText(value: string): string {
  return normalizeSearchText(value).replace(/[^a-z0-9]+/g, "");
}

/** @deprecated Use normalizeSearchText. Kept so older imports keep the same fold. */
export function normalizeSearch(value: string): string {
  return normalizeSearchText(value);
}

function haystack(player: { name: string; team: string }): { spaced: string; compact: string } {
  const spaced = `${normalizeSearchText(player.name)} ${normalizeSearchText(player.team)}`.trim();
  return { spaced, compact: compactSearchText(spaced) };
}

export function playerMatchesQuery(player: { name: string; team: string }, query: string): boolean {
  const needle = normalizeSearchText(query);
  if (!needle) return true;
  const hay = haystack(player);
  const compactNeedle = compactSearchText(needle);
  if (compactNeedle && hay.compact.includes(compactNeedle)) return true;
  return needle.split(" ").every((part) => {
    const compactPart = compactSearchText(part);
    return hay.spaced.includes(part) || (compactPart.length > 0 && hay.compact.includes(compactPart));
  });
}

function nameParts(name: string): { first: string; last: string; firstCompact: string; lastCompact: string } {
  const tokens = normalizeSearchText(name).split(" ").filter(Boolean);
  while (tokens.length > 1 && SUFFIXES.has(compactSearchText(tokens[tokens.length - 1] ?? ""))) tokens.pop();
  const first = tokens[0] ?? "";
  const last = tokens.length > 1 ? (tokens[tokens.length - 1] ?? first) : first;
  return {
    first,
    last,
    firstCompact: compactSearchText(first),
    lastCompact: compactSearchText(last),
  };
}

/** 0 = first name prefix, 1 = last name prefix, 2 = any other match. */
export function playerSearchRank(player: { name: string }, query: string): number {
  const needle = normalizeSearchText(query);
  const compactNeedle = compactSearchText(query);
  if (!needle && !compactNeedle) return 2;
  const parts = nameParts(player.name);
  if (
    (needle && (parts.first.startsWith(needle) || parts.first.startsWith(needle.split(" ")[0] ?? needle))) ||
    (compactNeedle && parts.firstCompact.startsWith(compactNeedle))
  ) {
    return 0;
  }
  if (
    (needle && parts.last.startsWith(needle)) ||
    (compactNeedle && parts.lastCompact.startsWith(compactNeedle))
  ) {
    return 1;
  }
  return 2;
}

export function suggestPlayers<T extends { name: string; team: string }>(players: T[], query: string, limit = 10): T[] {
  const needle = query.trim();
  if (!needle) return [];
  return players
    .filter((player) => playerMatchesQuery(player, needle))
    .sort((a, b) => {
      const rank = playerSearchRank(a, needle) - playerSearchRank(b, needle);
      if (rank !== 0) return rank;
      return a.name.localeCompare(b.name);
    })
    .slice(0, limit);
}

/** After a dropdown pick, the board filter is the player's exact stored name and that row stays visible. */
export function playersForSelectedName<T extends { name: string; team: string }>(players: T[], selectedName: string): T[] {
  return players.filter((player) => playerMatchesQuery(player, selectedName) && player.name === selectedName);
}
