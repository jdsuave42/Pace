"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { metricEntry } from "@/lib/metricGlossary";
import { useDeskMode } from "@/components/DeskMode";

type TipState = {
  top: number;
  left: number;
};

function place(anchor: DOMRect, tip: DOMRect): TipState {
  const pad = 8;
  const width = tip.width || 320;
  const height = tip.height || 120;
  let top = anchor.bottom + 8;
  let left = anchor.left;
  if (top + height > window.innerHeight - pad) top = anchor.top - height - 8;
  if (top < pad) top = pad;
  if (left + width > window.innerWidth - pad) left = window.innerWidth - width - pad;
  if (left < pad) left = pad;
  return { top, left };
}

export default function MetricTooltip({
  id,
  label,
  compact = false,
}: {
  id: string;
  label?: string;
  compact?: boolean;
}) {
  const entry = metricEntry(id);
  const { live } = useDeskMode();
  const text = label ?? entry?.abbr ?? entry?.name ?? id;
  const panelId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [coords, setCoords] = useState<TipState>({ top: 0, left: 0 });
  const closeTimer = useRef<number>(0);

  function show() {
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  }

  function hideSoon() {
    if (pinned) return;
    window.clearTimeout(closeTimer.current);
    closeTimer.current = window.setTimeout(() => setOpen(false), 80);
  }

  function close() {
    window.clearTimeout(closeTimer.current);
    setPinned(false);
    setOpen(false);
  }

  useLayoutEffect(() => {
    if (!open || !triggerRef.current || !panelRef.current) return;
    setCoords(place(triggerRef.current.getBoundingClientRect(), panelRef.current.getBoundingClientRect()));
  }, [open, entry?.formula, entry?.explanation]);

  useEffect(() => {
    const node = triggerRef.current;
    if (!node) return;
    const onOpen = () => show();
    const onClose = () => hideSoon();
    node.addEventListener("pp-tip-open", onOpen);
    node.addEventListener("pp-tip-close", onClose);
    return () => {
      node.removeEventListener("pp-tip-open", onOpen);
      node.removeEventListener("pp-tip-close", onClose);
    };
  }, [pinned]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close();
    };
    const onReposition = () => {
      if (!triggerRef.current || !panelRef.current) return;
      setCoords(place(triggerRef.current.getBoundingClientRect(), panelRef.current.getBoundingClientRect()));
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    window.addEventListener("scroll", onReposition, true);
    window.addEventListener("resize", onReposition);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("scroll", onReposition, true);
      window.removeEventListener("resize", onReposition);
    };
  }, [open]);

  if (!entry) return <span>{text}</span>;

  const popup = open && typeof document !== "undefined"
    ? createPortal(
        <div
          ref={panelRef}
          id={panelId}
          className="metric-tip-pop"
          role="tooltip"
          style={{ top: coords.top, left: coords.left }}
          onMouseEnter={show}
          onMouseLeave={hideSoon}
        >
          <strong>{entry.abbr && entry.abbr !== entry.name ? `${entry.name} · ${entry.abbr}` : entry.name}</strong>
          <p>{entry.explanation}</p>
          {entry.formula ? <code>{entry.formula}</code> : null}
          {entry.sample && !live ? <span className="metric-tip-sample">Sample</span> : null}
        </div>,
        document.body,
      )
    : null;

  return (
    <span className="metric-tip">
      <button
        ref={triggerRef}
        type="button"
        className={compact ? "metric-tip-trigger compact" : "metric-tip-trigger"}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={compact ? `Explain ${entry.name}` : undefined}
        onMouseEnter={show}
        onMouseLeave={hideSoon}
        onFocus={show}
        onBlur={hideSoon}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          if (pinned) close();
          else {
            setPinned(true);
            setOpen(true);
          }
        }}
      >
        {compact ? "i" : text}
      </button>
      {popup}
    </span>
  );
}

export function MetricSortLabel({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) {
  const host = useRef<HTMLSpanElement>(null);
  return (
    <span
      className="metric-sort-label"
      onMouseEnter={() => host.current?.querySelector<HTMLButtonElement>(".metric-tip-trigger")?.dispatchEvent(new Event("pp-tip-open"))}
      onMouseLeave={() => host.current?.querySelector<HTMLButtonElement>(".metric-tip-trigger")?.dispatchEvent(new Event("pp-tip-close"))}
    >
      {children}
      <span ref={host}>
        <MetricTooltip id={id} compact />
      </span>
    </span>
  );
}
