"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BRAND, socialLabel } from "@/lib/brand";
import type { AnalyticsPayload, PlayerRow, Sport } from "@/lib/types";

const LINKS = [
  { href: "/", label: "Stats" },
  { href: "/compare", label: "Compare" },
  { href: "/scores", label: "Scores" },
  { href: "/teams", label: "Teams" },
  { href: "/methodology", label: "Methodology" },
];

export function useSport(): [Sport, (s: Sport) => void] {
  const [sport, setSportState] = useState<Sport>("nba");
  useEffect(() => {
    const saved = window.localStorage.getItem("pp-sport");
    if (saved === "mlb" || saved === "nba") setSportState(saved);
  }, []);
  const setSport = (next: Sport) => {
    setSportState(next);
    window.localStorage.setItem("pp-sport", next);
    window.dispatchEvent(new Event("pp-sport"));
  };
  useEffect(() => {
    const on = () => {
      const saved = window.localStorage.getItem("pp-sport");
      if (saved === "mlb" || saved === "nba") setSportState(saved);
    };
    window.addEventListener("pp-sport", on);
    return () => window.removeEventListener("pp-sport", on);
  }, []);
  return [sport, setSport];
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sport, setSport] = useSport();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [pool, setPool] = useState<PlayerRow[]>([]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    const load = async () => {
      if (sport === "nba") {
        const data = (await fetch("/api/analytics?sport=nba").then((r) => r.json())) as AnalyticsPayload;
        setPool(data.players);
        return;
      }
      const [hitters, pitchers] = await Promise.all([
        fetch("/api/analytics?sport=mlb&role=hitters").then((r) => r.json()) as Promise<AnalyticsPayload>,
        fetch("/api/analytics?sport=mlb&role=pitchers").then((r) => r.json()) as Promise<AnalyticsPayload>,
      ]);
      setPool([...hitters.players, ...pitchers.players]);
    };
    load().catch(() => setPool([]));
  }, [open, sport]);

  const hits = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return pool.slice(0, 8);
    return pool.filter((p) => p.name.toLowerCase().includes(needle) || p.team.toLowerCase().includes(needle)).slice(0, 8);
  }, [pool, q]);

  return (
    <div className="shell">
      <header className="top">
        <Link href="/" className="brand">
          <div className="mark">P&P</div>
          <div>
            <strong>{BRAND.name}</strong>
            <span>{BRAND.watermark}</span>
          </div>
        </Link>
        <div className="sport" role="tablist" aria-label="Sport">
          <button className={sport === "nba" ? "on" : ""} onClick={() => setSport("nba")}>NBA</button>
          <button className={sport === "mlb" ? "on" : ""} onClick={() => setSport("mlb")}>MLB</button>
        </div>
        <nav className="nav">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={pathname === link.href ? "active" : ""}>
              {link.label}
            </Link>
          ))}
        </nav>
        <button className="searchbtn" onClick={() => setOpen(true)}>Search ⌘K</button>
      </header>
      {children}
      <footer>
        <div className="inner">
          <div>
            <span className="pill">{BRAND.watermark}</span>{" "}
            <span className="pill">{socialLabel()}</span>
          </div>
          <p>
            {BRAND.name} is an independent sports analytics platform and is not affiliated with, endorsed by, or sponsored by the NBA, MLB, or any team or players association.
          </p>
          <p>
            MLB counting totals are derived from the Lahman Baseball Database, copyright 1996–2025 SABR, via donation from Sean Lahman, and are used under{" "}
            <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Rate statistics on this site are calculated from those totals.
          </p>
          <p>
            NBA live scores, teams, and rosters use the BALLDONTLIE API when a key is configured. Player analytics fall back to a clearly labeled Sample Analytics Dataset when season averages are not available.
          </p>
        </div>
      </footer>
      {open && (
        <div className="modalback" onClick={() => setOpen(false)}>
          <div className="modal palette" onClick={(e) => e.stopPropagation()}>
            <strong>Find a player</strong>
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or team" />
            {hits.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setOpen(false);
                  router.push(`/player/${sport}/${p.id}`);
                }}
              >
                {p.name} · {p.team} · {p.pos}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
