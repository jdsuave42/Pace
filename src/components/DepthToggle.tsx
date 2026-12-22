"use client";

import { useDepth } from "@/lib/depth";

export default function DepthToggle() {
  const { mode, setMode } = useDepth();
  return (
    <div className="desk depth-toggle" role="group" aria-label="Simple or Deep Dive">
      <button type="button" className={mode === "simple" ? "on" : ""} aria-pressed={mode === "simple"} onClick={() => setMode("simple")}>Simple</button>
      <button type="button" className={mode === "deep" ? "on" : ""} aria-pressed={mode === "deep"} onClick={() => setMode("deep")}>Deep Dive</button>
    </div>
  );
}
