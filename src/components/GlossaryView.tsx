"use client";

import { useEffect, useMemo, useState } from "react";
import { glossaryFor, type GlossaryDesk } from "@/lib/glossary";

export default function GlossaryView() {
  const [desk, setDesk] = useState<GlossaryDesk>("nba");
  const [q, setQ] = useState("");
  const book = glossaryFor(desk);

  useEffect(() => {
    const hash = window.location.hash.replace("#", "");
    if (!hash) return;
    const node = document.getElementById(hash);
    node?.scrollIntoView({ block: "start" });
  }, [desk]);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return book.terms;
    return book.terms.filter((term) => {
      const hay = `${term.term} ${term.aliases.join(" ")} ${term.definition}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [book.terms, q]);

  return (
    <main>
      <div className="hero">
        <div>
          <p className="kicker">Desk reference</p>
          <h1>Glossary</h1>
          <p>Original Pace & Pitch definitions for the numbers and basketball ideas used around this almanac. Tracking terms stay educational when this desk cannot score them.</p>
        </div>
      </div>
      <div className="toolbar" role="tablist" aria-label="Glossary desk">
        <button type="button" role="tab" className={`chip ${desk === "nba" ? "on" : ""}`} aria-selected={desk === "nba"} onClick={() => setDesk("nba")}>NBA glossary</button>
        <button type="button" role="tab" className={`chip ${desk === "mlb" ? "on" : ""}`} aria-selected={desk === "mlb"} onClick={() => setDesk("mlb")}>MLB glossary</button>
      </div>
      {desk === "mlb" ? (
        <section className="card prose">
          <h2>Ballpark glossary</h2>
          <p>The MLB glossary will use this same search, category pills, and term anchors. It is not published yet. Switch back to the NBA glossary for the current reference.</p>
        </section>
      ) : (
        <>
          <div className="toolbar">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search terms, abbreviations, or definitions" aria-label="Search the NBA glossary" />
          </div>
          <nav className="pill-row" aria-label="Glossary categories">
            {book.categories.map((category) => (
              <a key={category.id} className="chip" href={`#${category.id}`}>{category.label}</a>
            ))}
          </nav>
          {book.categories.map((category) => {
            const terms = visible.filter((term) => term.category === category.id);
            if (!terms.length) return null;
            return (
              <section className="glossary-section" id={category.id} key={category.id}>
                <h2>{category.label}</h2>
                <div className="glossary-list">
                  {terms.map((term) => (
                    <article className="glossary-term" id={term.id} key={term.id}>
                      <h3>{term.term}</h3>
                      <p className="term-meta">{term.scored ? "Scored on NBA player ledgers when the box line supports it." : "Reference term. This desk does not invent player values for it."}</p>
                      <p>{term.definition}</p>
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
