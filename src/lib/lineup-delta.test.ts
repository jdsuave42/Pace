import assert from "node:assert/strict";
import test from "node:test";
import { formatLineupDelta, lineupDelta, lineupDeltaTone, lineupReferenceCombo } from "./lineup-delta";

test("lineup deltas are the signed gap from the reference row", () => {
  assert.equal(lineupDelta(57.6, 59.2), -1.6);
  assert.equal(formatLineupDelta(-1.6), "-1.6");
  assert.equal(formatLineupDelta(3.3), "+3.3");
  assert.equal(formatLineupDelta(0), "0.0");
  assert.equal(lineupDeltaTone("ts", -1.6), "worse");
  assert.equal(lineupDeltaTone("net", 3.3), "better");
  assert.equal(lineupDeltaTone("def", -0.5), "worse");
  assert.equal(lineupDeltaTone("oTov", -0.6), "worse");
  assert.equal(lineupDeltaTone("dEfg", -1.1), "worse");
  assert.equal(lineupDeltaTone("dTov", 0.8), "better");
  assert.equal(lineupDeltaTone("dFtr", 0.4), "better");
  assert.equal(lineupDeltaTone("def", 1.2), "better");
  assert.equal(lineupDeltaTone("pace", 0.4), "better");
  assert.equal(lineupDeltaTone("pace", -0.4), "worse");
  assert.equal(lineupDeltaTone("ts", 0), "flat");
});

test("the all-on lineup row is the reference when it is on the board", () => {
  const reference = lineupReferenceCombo([
    { id: "club", on: [], off: [], rates: { ts: 59.2 } },
    { id: "on", on: ["jokic"], off: [], rates: { ts: 59.2 } },
    { id: "off", on: [], off: ["jokic"], rates: { ts: 57.6 } },
  ]);
  assert.equal(reference?.id, "on");
});
