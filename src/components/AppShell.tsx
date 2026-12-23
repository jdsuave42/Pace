"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BRAND, socialLabel } from "@/lib/brand";
import { mlbIsLocked } from "@/lib/launch";
import { playerMatchesQuery } from "@/lib/player-search";
import { namedPlayers } from "@/lib/nba-roster";
import type { AnalyticsPayload, PlayerRow, Sport } from "@/lib/types";

const LINKS = [
  { href: "/", label: "Today" },
  { href: "/nba", label: "NBA Dashboard" },
  { href: "/players", label: "Players" },
  { href: "/teams", label: "Teams" },
  { href: "/nba/lineups", label: "Lineups" },
  { href: "/scores", label: "Games" },
  { href: "/nba/query", label: "Query Lab" },
  { href: "/learn", label: "Learn" },
];

function navActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/nba") return pathname === "/nba";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function useSport(): [Sport, (s: Sport) => void] {
  const [sport, setSportState] = useState<Sport>("nba");
  useEffect(() => {
    const saved = window.localStorage.getItem("pp-sport");
    if (saved === "nba" || (saved === "mlb" && !mlbIsLocked())) setSportState(saved);
  }, []);
  const setSport = (next: Sport) => {
    if (next === "mlb" && mlbIsLocked()) return;
    setSportState(next);
    window.localStorage.setItem("pp-sport", next);
    window.dispatchEvent(new Event("pp-sport"));
  };
  useEffect(() => {
    const on = () => {
      const saved = window.localStorage.getItem("pp-sport");
      if (saved === "nba" || (saved === "mlb" && !mlbIsLocked())) setSportState(saved);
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
  const onQuery = pathname === "/nba/query" || pathname === "/mlb/query";
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [pool, setPool] = useState<PlayerRow[]>([]);
  const [liveNote, setLiveNote] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
        setOpen(true);
      }
      if (!typing && e.key === "/") {
        e.preventDefault();
        searchRef.current?.focus();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: MouseEvent) => {
      if (!searchWrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, []);

  useEffect(() => {
    if ((pathname.startsWith("/nba/") || pathname.startsWith("/player/nba/")) && sport !== "nba") setSport("nba");
    if (!mlbIsLocked() && (pathname.startsWith("/mlb/") || pathname.startsWith("/player/mlb/")) && sport !== "mlb") setSport("mlb");
  }, [pathname, sport, setSport]);

  useEffect(() => {
    const load = async () => {
      if (sport === "nba") {
        const data = (await fetch("/api/analytics?sport=nba").then((r) => r.json())) as AnalyticsPayload;
        setPool(namedPlayers(data.players));
        return;
      }
      const [hitters, pitchers] = await Promise.all([
        fetch("/api/analytics?sport=mlb&role=hitters").then((r) => r.json()) as Promise<AnalyticsPayload>,
        fetch("/api/analytics?sport=mlb&role=pitchers").then((r) => r.json()) as Promise<AnalyticsPayload>,
      ]);
      setPool([...hitters.players, ...pitchers.players]);
    };
    load().catch(() => setPool([]));
  }, [sport]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/nba/health")
      .then((response) => response.json())
      .then((payload: { hasKey?: boolean; playersCount?: number; teamsCount?: number; lastError?: string | null }) => {
        if (cancelled) return;
        if (!payload.hasKey) {
          setLiveNote("");
          return;
        }
        if (payload.lastError) {
          setLiveNote(payload.lastError);
          return;
        }
        if (!payload.playersCount || !payload.teamsCount) {
          setLiveNote("Live BALLDONTLIE players or teams did not load. The board is empty until the next successful read.");
          return;
        }
        setLiveNote("");
      })
      .catch(() => {
        if (!cancelled) setLiveNote("Live NBA data could not be checked. Refresh the page to try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [sport, pathname]);

  const hits = useMemo(() => {
    const needle = q.trim();
    if (!needle) return [];
    return pool.filter((player) => playerMatchesQuery(player, needle)).slice(0, 8);
  }, [pool, q]);

  return (
    <div className="shell" data-sport={sport}>
      <a className="skip" href="#content">Skip to content</a>
      <header className="masthead">
        <div className="mast-top">
          <Link href="/" className="brand">
            <img src="/images/pace-and-pitch-emblem.png" alt="" width={54} height={54} />
            <span className="wordmark">
              <strong>PACE & PITCH</strong>
              <em>NBA and MLB almanac</em>
            </span>
          </Link>
          <div className="desk" role="group" aria-label="Sport desk">
            <button type="button" className={sport === "nba" && pathname !== "/mlb" ? "on" : ""} aria-pressed={sport === "nba" && pathname !== "/mlb"} onClick={() => {
              setSport("nba");
              if (onQuery || pathname === "/mlb") router.push(pathname === "/mlb" ? "/" : "/nba/query");
            }}>NBA</button>
            <button
              type="button"
              className={sport === "mlb" || pathname === "/mlb" ? "on" : ""}
              aria-pressed={sport === "mlb" || pathname === "/mlb"}
              onClick={() => {
                if (mlbIsLocked()) {
                  router.push("/mlb");
                  return;
                }
                setSport("mlb");
                if (onQuery) router.push("/mlb/query");
              }}
            >{mlbIsLocked() ? "MLB · Soon" : "MLB"}</button>
          </div>
          <div className="searchwrap" ref={searchWrapRef}>
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              placeholder="Search players"
              aria-label="Search players by name or club"
              aria-expanded={open && hits.length > 0}
              aria-controls="player-search-results"
            />
            {open && hits.length > 0 && (
              <div className="searchresults" id="player-search-results" role="listbox">
                {hits.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    onClick={() => {
                      setOpen(false);
                      setQ("");
                      router.push(`/player/${sport}/${p.id}`);
                    }}
                  >
                    {p.name} · {p.team} · {p.pos}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
        <nav className="mast-nav" aria-label="Primary">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={navActive(pathname, link.href) ? "active" : ""}>
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
      {liveNote ? <p className="livenote" role="status">{liveNote}</p> : null}
      <div id="content">{children}</div>
      <footer>
        <div className="inner">
          <div>
            <span>{BRAND.watermark}</span>
            {" · "}
            <span>{socialLabel()}</span>
          </div>
          <nav className="footer-links" aria-label="Site">
            <Link href="/">Today</Link>
            <Link href="/nba">NBA Dashboard</Link>
            <Link href="/teams">Teams</Link>
            <Link href="/nba/lineups">NBA Lineup Data</Link>
            <Link href="/scores">Games & Matchups</Link>
            <Link href="/nba/query">NBA Query Lab</Link>
            <Link href="/learn">Learn</Link>
            <Link href={mlbIsLocked() ? "/mlb" : "/mlb/query"}>{mlbIsLocked() ? "MLB · Coming Soon" : "MLB Query Lab"}</Link>
            <Link href="/glossary">Glossary</Link>
            <Link href="/methodology">Formulas</Link>
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/disclaimer">Disclaimer</Link>
          </nav>
          <p>
            {BRAND.name} is an independent sports statistics website and is not affiliated with, endorsed by, or sponsored by the NBA, MLB, NFL, any professional sports league, team, players association, or BALLDONTLIE.
          </p>
          <p>
            MLB counting totals are derived from the Lahman Baseball Database, copyright 1996–2025 SABR, via donation from Sean Lahman, and are used under{" "}
            <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a>. Rate statistics on this site are calculated from those totals.
          </p>
          <p>
            NBA scores, clubs, and rosters use the BALLDONTLIE API when a key is configured. Player figures fall back to a clearly labeled Sample Analytics Dataset when season averages are not available.
          </p>
        </div>
      </footer>
    </div>
  );
}
