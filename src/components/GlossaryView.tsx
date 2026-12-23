"use client";

import { useEffect, useMemo, useState } from "react";
import { glossaryPage } from "@/lib/glossaryPage";
import type { GlossaryDesk } from "@/lib/glossary";
import { useDeskMode } from "@/components/DeskMode";
import { mlbIsLocked } from "@/lib/launch";

export default function GlossaryView() {
  const [desk, setDesk] = useState<GlossaryDesk>("nba");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const book = glossaryPage(desk);
  const { live } = useDeskMode();

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (!hash) return;
    const node = document.getElementById(hash);
    node?.scrollIntoView({ block: "start" });
  }, [desk]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return book.terms.filter((term) => {
      if (category !== "all" && term.category !== category) return false;
      if (!needle) return true;
      const hay = `${term.term} ${term.aliases.join(" ")} ${term.definition} ${term.formula ?? ""}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [book.terms, q, category]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Desk reference</p>
          <h1>Glossary</h1>
          <p>Pace & Pitch definitions for the numbers and basketball ideas used around this almanac. Metric explanations and formulas on this page are the same entries the hover and tap notes use.</p>
        </div>
      </div>
      <div className="toolbar" role="tablist" aria-label="Glossary desk">
        <button type="button" role="tab" className={`chip ${desk === "nba" ? "on" : ""}`} aria-selected={desk === "nba"} onClick={() => { setDesk("nba"); setCategory("all"); }}>NBA glossary</button>
        {!mlbIsLocked() && <button type="button" role="tab" className={`chip ${desk === "mlb" ? "on" : ""}`} aria-selected={desk === "mlb"} onClick={() => setDesk("mlb")}>MLB glossary</button>}
      </div>
      {desk === "mlb" ? (
        <section className="card prose">
          <h2>Ballpark glossary</h2>
          <p>MLB · Coming Soon. The baseball glossary stays locked with the rest of the MLB desk. Switch back to the NBA glossary for the current reference.</p>
        </section>
      ) : (
        <>
          <div className="toolbar">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search terms, abbreviations, formulas, or definitions" aria-label="Search the NBA glossary" />
            <label className="season-select">
              <span>Section</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter the glossary by section">
                <option value="all">All sections</option>
                {book.categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </select>
            </label>
          </div>
          <nav className="pill-row" aria-label="Glossary categories">
            <button type="button" className={`chip ${category === "all" ? "on" : ""}`} onClick={() => setCategory("all")}>All sections</button>
            {book.categories.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`chip ${category === item.id ? "on" : ""}`}
                onClick={() => {
                  setCategory(item.id);
                  document.getElementById(item.id)?.scrollIntoView({ block: "start" });
                }}
              >
                {item.label}
              </button>
            ))}
          </nav>
          {book.categories.map((item) => {
            const terms = visible.filter((term) => term.category === item.id);
            if (!terms.length) return null;
            return (
              <section className="glossary-section" id={item.id} key={item.id}>
                <h2>{item.label}</h2>
                <div className="glossary-list">
                  {terms.map((term) => (
                    <article className="glossary-term" id={term.id} key={term.id}>
                      <h3>{term.term}</h3>
                      <p className="term-meta">
                        {term.sample && !live ? "Sample figure on this desk." : term.scored ? "Used on this desk when the figure is shown." : "Reference term. This desk does not invent a player value for it."}
                      </p>
                      <p>{term.definition}</p>
                      {term.formula ? <code className="glossary-formula">{term.formula}</code> : null}
                    </article>
                  ))}
                </div>
              </section>
            );
          })}
          {visible.length === 0 && <p className="muted">No glossary terms match that search.</p>}
        </>
      )}
    </main>
  );
}
