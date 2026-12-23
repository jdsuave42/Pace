"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ChartScatter,
  GitCompare,
  LayoutDashboard,
  Menu,
  Moon,
  Newspaper,
  Search,
  Sun,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { BRAND, socialLabel } from "@/lib/brand";
import { mlbIsLocked } from "@/lib/launch";
import { suggestPlayers } from "@/lib/player-search";
import { namedPlayers } from "@/lib/nba-roster";
import { normalizeSearchText } from "@/lib/player-search";
import Monogram from "@/components/Monogram";
import type { AnalyticsPayload, PlayerRow, Sport } from "@/lib/types";
import type { TeamPower } from "@/lib/nba-power";

const LINKS = [
  { href: "/", label: "Today", icon: Newspaper },
  { href: "/nba", label: "NBA Dashboard", icon: LayoutDashboard },
  { href: "/teams", label: "Teams", icon: Trophy },
  { href: "/nba/lineups", label: "NBA Lineup Data", icon: Users },
  { href: "/nba/query", label: "NBA Query Lab", icon: ChartScatter },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/chart-lab", label: "Chart Lab", icon: ChartScatter },
  { href: "/scores", label: "Games", icon: CalendarDays },
  { href: "/glossary", label: "Glossary", icon: BookOpen },
];

function navActive(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  if (href === "/nba") return pathname === "/nba" || pathname === "/players";
  if (href === "/teams") return pathname === "/teams" || pathname.startsWith("/teams/");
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

function readTheme(): "light" | "dark" {
  const saved = window.localStorage.getItem("pp-theme");
  if (saved === "light" || saved === "dark") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sport, setSport] = useSport();
  const onQuery = pathname === "/nba/query" || pathname === "/mlb/query";
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [activeHit, setActiveHit] = useState(0);
  const [hitMoved, setHitMoved] = useState(false);
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [pool, setPool] = useState<PlayerRow[]>([]);
  const [teams, setTeams] = useState<TeamPower[]>([]);
  const [liveNote, setLiveNote] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const searchWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const next = readTheme();
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
  }, []);

  useEffect(() => {
    setMenu(false);
    setOpen(false);
  }, [pathname]);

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
      if (e.key === "Escape") {
        setOpen(false);
        setMenu(false);
      }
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
        const [data, power] = await Promise.all([
          fetch("/api/analytics?sport=nba").then((r) => r.json()) as Promise<AnalyticsPayload>,
          fetch("/api/power").then((r) => r.json()) as Promise<{ teams: TeamPower[] }>,
        ]);
        setPool(namedPlayers(data.players ?? []));
        setTeams(power.teams ?? []);
        return;
      }
      const [hitters, pitchers] = await Promise.all([
        fetch("/api/analytics?sport=mlb&role=hitters").then((r) => r.json()) as Promise<AnalyticsPayload>,
        fetch("/api/analytics?sport=mlb&role=pitchers").then((r) => r.json()) as Promise<AnalyticsPayload>,
      ]);
      setPool([...hitters.players, ...pitchers.players]);
      setTeams([]);
    };
    load().catch(() => {
      setPool([]);
      setTeams([]);
    });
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
          Promise.all([
            fetch("/api/analytics?sport=nba").then((response) => response.json() as Promise<{ players?: unknown[] }>),
            fetch("/api/power").then((response) => response.json() as Promise<{ teams?: unknown[] }>),
          ]).then(([analytics, power]) => {
            if (cancelled) return;
            if ((analytics.players?.length ?? 0) > 0 && (power.teams?.length ?? 0) > 0) {
              setLiveNote("");
              return;
            }
            setLiveNote("Live BALLDONTLIE players or teams did not load. The board is empty until the next successful read.");
          }).catch(() => {
            if (!cancelled) setLiveNote("Live BALLDONTLIE players or teams did not load. The board is empty until the next successful read.");
          });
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
    return suggestPlayers(pool, needle, 8);
  }, [pool, q]);

  const teamHits = useMemo(() => {
    const needle = normalizeSearchText(q);
    if (!needle || sport !== "nba") return [];
    return teams.filter((team) => normalizeSearchText(`${team.abbr} ${team.name}`).includes(needle)).slice(0, 4);
  }, [teams, q, sport]);

  const searchChoices = useMemo(() => {
    const choices: { id: string; href?: string; ask?: boolean }[] = [
      ...hits.map((player) => ({ id: player.id, href: `/player/${sport}/${player.id}` })),
      ...teamHits.map((team) => ({ id: team.abbr, href: `/teams/${team.abbr}` })),
    ];
    if (q.trim()) choices.push({ id: "ask", ask: true });
    return choices;
  }, [hits, teamHits, q, sport]);

  useEffect(() => {
    setActiveHit(0);
    setHitMoved(false);
  }, [q]);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    window.localStorage.setItem("pp-theme", next);
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next;
  }

  function goSearch() {
    const needle = q.trim();
    if (!needle) return;
    if (hits.length === 1 && teamHits.length === 0) {
      router.push(`/player/${sport}/${hits[0].id}`);
    } else if (teamHits.length === 1 && hits.length === 0) {
      router.push(`/teams/${teamHits[0].abbr}`);
    } else {
      router.push(`/?q=${encodeURIComponent(needle)}`);
    }
    setOpen(false);
    setQ("");
  }

  function openChoice(index: number) {
    const choice = searchChoices[index];
    if (!choice || choice.ask || !choice.href) {
      goSearch();
      return;
    }
    setOpen(false);
    setQ("");
    router.push(choice.href);
  }

  return (
    <div className="shell" data-sport={sport}>
      <a className="skip" href="#content">Skip to content</a>
      <header className="masthead">
        <div className="mast-top">
          <Link href="/" className="brand">
            <img src="/images/pace-and-pitch-emblem.png" alt="" width={54} height={54} />
            <span className="wordmark">
              <strong>PACE & PITCH</strong>
              <em>NBA analytics desk</em>
            </span>
          </Link>
          <div className="desk" role="group" aria-label="Sport desk">
            <button type="button" className={sport === "nba" && pathname !== "/mlb" ? "on" : ""} aria-pressed={sport === "nba" && pathname !== "/mlb"} onClick={() => {
              setSport("nba");
              if (onQuery || pathname === "/mlb") router.push(pathname === "/mlb" ? "/" : "/nba/query");
            }}>NBA</button>
            <button
              type="button"
              className={`soon ${sport === "mlb" || pathname === "/mlb" ? "on" : ""}`}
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
            <Search className="search-icon" size={16} aria-hidden="true" />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setOpen(true);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && searchChoices.length > 0) {
                  event.preventDefault();
                  setOpen(true);
                  setHitMoved(true);
                  setActiveHit((current) => Math.min(searchChoices.length - 1, current + 1));
                } else if (event.key === "ArrowUp" && searchChoices.length > 0) {
                  event.preventDefault();
                  setOpen(true);
                  setHitMoved(true);
                  setActiveHit((current) => Math.max(0, current - 1));
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  const shortLookup = q.trim().split(/\s+/).length <= 2;
                  if (open && searchChoices.length > 0 && (hitMoved || shortLookup)) openChoice(activeHit);
                  else goSearch();
                }
              }}
              placeholder="Search or ask"
              aria-label="Search players, teams, or ask a natural-language question"
              aria-expanded={open}
              aria-controls="player-search-results"
              aria-activedescendant={open && searchChoices[activeHit] ? `search-hit-${searchChoices[activeHit].id}` : undefined}
              role="combobox"
              aria-autocomplete="list"
            />
            <kbd className="search-kbd">⌘K</kbd>
            {open && (hits.length > 0 || teamHits.length > 0 || q.trim()) && (
              <div className="searchresults" id="player-search-results" role="listbox">
                {hits.map((p, index) => (
                  <button
                    key={p.id}
                    id={`search-hit-${p.id}`}
                    type="button"
                    role="option"
                    aria-selected={activeHit === index}
                    className={activeHit === index ? "on" : ""}
                    onMouseEnter={() => setActiveHit(index)}
                    onClick={() => openChoice(index)}
                  >
                    <Monogram name={p.name} team={p.team} />
                    <span>{p.name} · {p.team} · {p.pos}</span>
                  </button>
                ))}
                {teamHits.map((team, index) => {
                  const choiceIndex = hits.length + index;
                  return (
                    <button
                      key={team.abbr}
                      id={`search-hit-${team.abbr}`}
                      type="button"
                      role="option"
                      aria-selected={activeHit === choiceIndex}
                      className={activeHit === choiceIndex ? "on" : ""}
                      onMouseEnter={() => setActiveHit(choiceIndex)}
                      onClick={() => openChoice(choiceIndex)}
                    >
                      <Monogram name={team.abbr} team={team.abbr} />
                      <span>{team.abbr} · {team.name}</span>
                    </button>
                  );
                })}
                {q.trim() && (
                  <button
                    type="button"
                    id="search-hit-ask"
                    className={`search-ask${activeHit === hits.length + teamHits.length ? " on" : ""}`}
                    role="option"
                    aria-selected={activeHit === hits.length + teamHits.length}
                    onMouseEnter={() => setActiveHit(hits.length + teamHits.length)}
                    onClick={goSearch}
                  >
                    Ask “{q.trim()}”
                  </button>
                )}
              </div>
            )}
          </div>
          <button type="button" className="icon-btn theme-toggle" onClick={toggleTheme} aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}>
            {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <button type="button" className="icon-btn menu-toggle" onClick={() => setMenu((value) => !value)} aria-expanded={menu} aria-controls="mobile-nav" aria-label={menu ? "Close menu" : "Open menu"}>
            {menu ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        <nav className="mast-nav" aria-label="Primary">
          {LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <Link key={link.href} href={link.href} className={navActive(pathname, link.href) ? "active" : ""}>
                <Icon size={14} aria-hidden="true" />
                {link.label}
              </Link>
            );
          })}
        </nav>
        {menu && (
          <nav className="mobile-drawer" id="mobile-nav" aria-label="Mobile">
            {LINKS.map((link) => {
              const Icon = link.icon;
              return (
                <Link key={link.href} href={link.href} className={navActive(pathname, link.href) ? "active" : ""}>
                  <Icon size={16} aria-hidden="true" />
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}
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
            <Link href="/nba/query">NBA Query Lab</Link>
            <Link href="/compare">Compare</Link>
            <Link href="/chart-lab">Chart Lab</Link>
            <Link href="/scores">Games</Link>
            <Link href="/glossary">Glossary</Link>
            <Link href="/learn">Learn</Link>
            <span className="soon-pill" aria-disabled="true">MLB · Soon</span>
            <Link href="/methodology">Formulas</Link>
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/disclaimer">Disclaimer</Link>
          </nav>
          <p>
            {BRAND.name} is an independent sports statistics website and is not affiliated with, endorsed by, or sponsored by the NBA, MLB, NFL, any professional sports league, team, players association, or BALLDONTLIE.
          </p>
          <p>
            NBA scores, clubs, and rosters use the BALLDONTLIE API when a key is configured. If a selected season has no live figures, the desk shows Season not available instead of filling the board with another season.
          </p>
        </div>
      </footer>
    </div>
  );
}
