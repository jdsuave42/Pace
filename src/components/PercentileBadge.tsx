import { metricTier, percentileOrdinal } from "@/lib/percentile";

export function PercentileBadge({
  value,
  metricKey,
  metricValue,
}: {
  value: number;
  metricKey: string;
  metricValue: number | null | undefined;
}) {
  const tier = metricTier(metricKey, metricValue);
  return (
    <span className={`pct-badge${tier ? ` ${tier}` : ""}`} title={`${percentileOrdinal(value)} percentile`}>
      {value}
    </span>
  );
}
