import assert from "node:assert/strict";
import test from "node:test";
import { metricTier } from "./percentile";

test("metric colors follow stored value thresholds", () => {
  assert.equal(metricTier("tpar", 0.6), "high");
  assert.equal(metricTier("ts", 0.545), "low");
  assert.equal(metricTier("tovPct", 0.077), "high");
  assert.equal(metricTier("dfgDiff", -0.03), "high");
  assert.equal(metricTier("boxDef", 111), "high");
  assert.equal(metricTier("tovPct", 0.10516), "high");
  assert.equal(metricTier("ast36", 4.4727), "high");
});

test("threshold endpoints stay inclusive and lower-is-better metrics invert", () => {
  assert.equal(metricTier("ts", 0.549), "low");
  assert.equal(metricTier("ts", 0.55), "mid");
  assert.equal(metricTier("ts", 0.599), "mid");
  assert.equal(metricTier("ts", 0.6), "high");
  assert.equal(metricTier("tovPct", 0.105), "high");
  assert.equal(metricTier("tovPct", 0.12), "mid");
  assert.equal(metricTier("tovPct", 0.14), "low");
  assert.equal(metricTier("dfgDiff", 0.021), "low");
  assert.equal(metricTier("rimDiff", -0.031), "high");
  assert.equal(metricTier("rimDiff", 0.031), "low");
  assert.equal(metricTier("boxDef", 112), "high");
  assert.equal(metricTier("boxDef", 117), "low");
});

test("rim pressure uses the underlying rim difference, and missing values stay uncolored", () => {
  assert.equal(metricTier("rimPressure", -0.04), "high");
  assert.equal(metricTier("rimPressure", 0.04), "low");
  assert.equal(metricTier("rimPressure", 0), "mid");
  assert.equal(metricTier("ts", null), null);
  assert.equal(metricTier("ts", undefined), null);
  assert.equal(metricTier("ts", Number.NaN), null);
  assert.equal(metricTier("pace", 99.2), null);
  assert.equal(metricTier("ofd", 1.2), null);
  assert.equal(metricTier("fg3a36", 8.4), "high");
  assert.equal(metricTier("fg3a36", 3.4), "low");
  assert.equal(metricTier("fga36", 10.9), "low");
  assert.equal(metricTier("fga36", 12), "mid");
  assert.equal(metricTier("fga36", 14.5), "high");
  assert.equal(metricTier("fga36", 24.9), "high");
  assert.equal(metricTier("fta36", 4.2), "mid");
  assert.equal(metricTier("fta36", 5.5), "high");
  assert.equal(metricTier("ops", 0.8), null);
});

test("lineup play metrics use percent-point storage", () => {
  assert.equal(metricTier("passTov", 5.5), "high");
  assert.equal(metricTier("passTov", 8), "low");
  assert.equal(metricTier("sTov", 4.5), "high");
  assert.equal(metricTier("ownMiss", 8), "high");
  assert.equal(metricTier("teamMiss", 2.9), "low");
  assert.equal(metricTier("sixFactor", 1), "high");
  assert.equal(metricTier("sixFactor", -1.1), "low");
  assert.equal(metricTier("rapm", 2), "high");
  assert.equal(metricTier("teamFtr", 28), "high");
  assert.equal(metricTier("teamDef", 113.5), "high");
});
