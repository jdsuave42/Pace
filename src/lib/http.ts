/**
 * Shared league data is the same for every visitor, so a CDN in front of the site may keep it
 * briefly and serve a slightly older copy while it fetches a new one. Browsers always recheck.
 */
export const SHARED_DATA_CACHE = "public, max-age=0, s-maxage=30, stale-while-revalidate=300";
