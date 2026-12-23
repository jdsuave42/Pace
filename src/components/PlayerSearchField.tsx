"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { suggestPlayers } from "@/lib/player-search";

type SearchPlayer = { id: string; name: string; team: string; pos?: string };

export default function PlayerSearchField({
  players,
  value,
  onChange,
  onSelect,
  placeholder,
  ariaLabel,
}: {
  players: SearchPlayer[];
  value: string;
  onChange: (value: string) => void;
  onSelect: (player: SearchPlayer) => void;
  placeholder: string;
  ariaLabel: string;
}) {
  const listId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const hits = useMemo(() => suggestPlayers(players, value, 10), [players, value]);
  const show = open && value.trim().length > 0 && hits.length > 0;

  useEffect(() => {
    setActive(0);
  }, [value]);

  useEffect(() => {
    const onPointer = (event: MouseEvent) => {
      if (!wrapRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, []);

  function choose(player: SearchPlayer) {
    onSelect(player);
    setOpen(false);
  }

  return (
    <div className="player-search" ref={wrapRef}>
      <input
        value={value}
        placeholder={placeholder}
        aria-label={ariaLabel}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={show}
        aria-controls={listId}
        aria-activedescendant={show ? `${listId}-${hits[active]?.id ?? ""}` : undefined}
        autoComplete="off"
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            return;
          }
          if (!show) return;
          if (event.key === "ArrowDown") {
            event.preventDefault();
            setActive((index) => (index + 1) % hits.length);
          } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setActive((index) => (index - 1 + hits.length) % hits.length);
          } else if (event.key === "Enter" && hits[active]) {
            event.preventDefault();
            choose(hits[active]);
          }
        }}
      />
      {show && (
        <div className="searchresults" id={listId} role="listbox" aria-label="Matching players">
          {hits.map((player, index) => (
            <button
              key={player.id}
              id={`${listId}-${player.id}`}
              type="button"
              role="option"
              aria-selected={index === active}
              className={index === active ? "on" : ""}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(player)}
            >
              {player.name} · {player.team}{player.pos ? ` · ${player.pos}` : ""}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
