import assert from "node:assert/strict";
import test from "node:test";
import { canonicalNbaPlayerId } from "./player-id";

test("NBA player ids reject non-numeric and non-positive values", () => {
  assert.equal(canonicalNbaPlayerId("abc"), null);
  assert.equal(canonicalNbaPlayerId("0"), null);
  assert.equal(canonicalNbaPlayerId("-4"), null);
  assert.equal(canonicalNbaPlayerId("bdl-0"), null);
  assert.equal(canonicalNbaPlayerId("999999999"), "bdl-999999999");
  assert.equal(canonicalNbaPlayerId("bdl-237"), "bdl-237");
  assert.equal(canonicalNbaPlayerId("nba-lal-lebron-james"), "nba-lal-lebron-james");
});
