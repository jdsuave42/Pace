export function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function playerMatchesQuery(player: { name: string; team: string }, query: string): boolean {
  const needle = normalizeSearch(query);
  if (!needle) return true;
  const haystack = `${normalizeSearch(player.name)} ${normalizeSearch(player.team)}`;
  return needle.split(" ").every((part) => haystack.includes(part));
}
