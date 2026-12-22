import { percentileOrdinal, percentileTier } from "@/lib/percentile";

export function PercentileBadge({ value }: { value: number }) {
  const tier = percentileTier(value);
  return (
    <span className={`pct-badge ${tier}`} title={`${percentileOrdinal(value)} percentile`}>
      {value}
    </span>
  );
}

export function PercentileLegend() {
  return (
    <p className="pct-legend" aria-label="Percentile color scale">
      <span><i className="low" aria-hidden="true" />Red: below 33rd</span>
      <span><i className="mid" aria-hidden="true" />Yellow: 33rd to 66th</span>
      <span><i className="high" aria-hidden="true" />Green: 67th or higher</span>
    </p>
  );
}
