import { glossaryFor, type GlossaryCategory, type GlossaryDesk, type GlossaryTerm } from "./glossary";
import { METRIC_GLOSSARY, metricEntry } from "./metricGlossary";

export type GlossaryPageTerm = {
  id: string;
  term: string;
  aliases: string[];
  category: string;
  definition: string;
  formula?: string;
  scored: boolean;
  sample?: boolean;
  metricId?: string;
};

function fromConcept(term: GlossaryTerm): GlossaryPageTerm {
  const metric = term.metricId ? metricEntry(term.metricId) : undefined;
  return {
    id: term.id,
    term: term.term,
    aliases: [...term.aliases, ...(metric ? [metric.name, metric.abbr ?? "", ...metric.aliases] : [])].filter(Boolean),
    category: term.category,
    definition: metric?.explanation ?? term.definition,
    formula: metric?.formula ?? term.formula,
    scored: term.scored || Boolean(metric),
    sample: metric?.sample,
    metricId: term.metricId,
  };
}

function fromMetric(id: string): GlossaryPageTerm | undefined {
  const metric = metricEntry(id);
  if (!metric) return undefined;
  return {
    id: `metric-${metric.id}`,
    term: metric.abbr && metric.abbr !== metric.name ? `${metric.name} (${metric.abbr})` : metric.name,
    aliases: [metric.id, metric.name, metric.abbr ?? "", ...metric.aliases].filter(Boolean),
    category: "desk-metrics",
    definition: metric.explanation,
    formula: metric.formula,
    scored: true,
    sample: metric.sample,
    metricId: metric.id,
  };
}

export function glossaryPage(desk: GlossaryDesk): { categories: GlossaryCategory[]; terms: GlossaryPageTerm[] } {
  const book = glossaryFor(desk);
  if (desk === "mlb") return { categories: book.categories, terms: [] };
  const concepts = book.terms.map(fromConcept);
  const linked = new Set(concepts.map((term) => term.metricId).filter(Boolean));
  const deskMetrics = METRIC_GLOSSARY
    .filter((metric) => !linked.has(metric.id))
    .map((metric) => fromMetric(metric.id))
    .filter((term): term is GlossaryPageTerm => Boolean(term));
  return { categories: book.categories, terms: [...concepts, ...deskMetrics] };
}
