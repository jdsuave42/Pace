"use client";

import { createContext, useContext, useEffect, useState } from "react";

export type DepthMode = "simple" | "deep";

const DepthContext = createContext<{ mode: DepthMode; setMode: (mode: DepthMode) => void }>({
  mode: "simple",
  setMode: () => undefined,
});

export function DepthProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<DepthMode>("simple");
  useEffect(() => {
    const saved = window.localStorage.getItem("pp-depth");
    if (saved === "deep" || saved === "simple") setModeState(saved);
  }, []);
  const setMode = (next: DepthMode) => {
    setModeState(next);
    window.localStorage.setItem("pp-depth", next);
  };
  return <DepthContext.Provider value={{ mode, setMode }}>{children}</DepthContext.Provider>;
}

export function useDepth() {
  return useContext(DepthContext);
}

export const PLAIN_LABELS: Record<string, string> = {
  ts: "Shooting Efficiency",
  efg: "Shot Making",
  pts36: "Scoring per 36",
  ast36: "Playmaking per 36",
  reb36: "Rebounding per 36",
  stl36: "Steals per 36",
  blk36: "Blocks per 36",
  tovPct: "Turnover Rate",
  ftr: "Free-Throw Rate",
  tpar: "Three-Point Rate",
  rts: "Shooting vs League",
  net: "Net Rating",
  off: "Offense Rating",
  def: "Defense Rating",
  pace: "Pace",
};
