"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

type DeskState = { live: boolean; updatedAt?: string; label: string };

const DeskModeContext = createContext<DeskState>({ live: false, label: "Sample Analytics Dataset" });

export function DeskModeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DeskState>({ live: false, label: "Sample Analytics Dataset" });

  useEffect(() => {
    let cancelled = false;
    const read = () => {
      fetch("/api/status")
        .then((response) => response.json())
        .then((payload: { nbaMode?: string; nbaLabel?: string; updatedAt?: string }) => {
          if (cancelled) return;
          setState({
            live: payload.nbaMode === "live",
            updatedAt: payload.updatedAt,
            label: payload.nbaLabel ?? "Sample Analytics Dataset",
          });
        })
        .catch(() => undefined);
    };
    read();
    const timer = window.setInterval(read, 180_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  return <DeskModeContext.Provider value={state}>{children}</DeskModeContext.Provider>;
}

export function useDeskMode(): DeskState {
  return useContext(DeskModeContext);
}
