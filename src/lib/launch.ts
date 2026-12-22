/** Flip to false to reopen the MLB desk. The MLB pages and data loaders stay in the repo. */
export const MLB_LOCKED = true;

export function mlbIsLocked(): boolean {
  return MLB_LOCKED;
}
