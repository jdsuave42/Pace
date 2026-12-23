import { notFound } from "next/navigation";
import { NBA_TEAMS } from "@/lib/nba-teams";
import TeamDesk from "./TeamDesk";

export default async function TeamPage({ params }: { params: Promise<{ abbr: string }> }) {
  const { abbr } = await params;
  const key = abbr.toUpperCase();
  if (!NBA_TEAMS.some((team) => team.abbr === key)) notFound();
  return <TeamDesk />;
}
