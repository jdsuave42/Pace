"use client";

export default function LastUpdated({ at }: { at?: string }) {
  if (!at) return null;
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return null;
  const label = when.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return <span className="sample-note">Last updated {label}</span>;
}
