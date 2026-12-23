import { initials } from "@/lib/format";
import { nbaConference } from "@/lib/nba-teams";

export default function Monogram({
  name,
  team,
  size = "sm",
}: {
  name: string;
  team?: string;
  size?: "sm" | "lg";
}) {
  const conference = team ? nbaConference(team) : "neutral";
  const mark = name.trim().length <= 3 && !/\s/.test(name.trim()) ? name.trim().toUpperCase() : initials(name);
  return (
    <span className={`mono scout-badge conf-${conference}${size === "lg" ? " mono-lg" : ""}`} aria-hidden="true">
      {mark}
    </span>
  );
}
