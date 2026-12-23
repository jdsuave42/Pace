import assert from "node:assert/strict";
import test from "node:test";
import { externalCacheMode, packCacheValue, unpackCacheValue } from "./upstash-cache";

test("Upstash cache stays local when the REST credentials are missing", () => {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  assert.equal(externalCacheMode(), "local");
  if (url) process.env.UPSTASH_REDIS_REST_URL = url;
  if (token) process.env.UPSTASH_REDIS_REST_TOKEN = token;
});

test("packed cache values round-trip through gzip", () => {
  const packed = packCacheValue({ gameId: 12, ok: true }, Date.now() + 60_000);
  const unpacked = unpackCacheValue(packed);
  assert.deepEqual(unpacked?.value, { gameId: 12, ok: true });
});
