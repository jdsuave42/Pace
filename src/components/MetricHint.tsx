"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { glossaryTerm } from "@/lib/glossary";

export default function MetricHint({ glossaryId, label }: { glossaryId?: string; label: string }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const term = glossaryId ? glossaryTerm(glossaryId) : undefined;
  if (!term) return <span>{label}</span>;

  return (
    <span className="metric-hint">
      <button
        type="button"
        className="hint-btn"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        {label}
      </button>
      {open && (
        <span className="hint-panel" id={panelId} role="note">
          {term.definition}{" "}
          <Link href={`/glossary#${term.id}`}>Open glossary</Link>
        </span>
      )}
    </span>
  );
}
