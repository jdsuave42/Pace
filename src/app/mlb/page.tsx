import MlbComingSoon from "@/components/MlbComingSoon";
import { mlbIsLocked } from "@/lib/launch";
import { redirect } from "next/navigation";

export const metadata = {
  title: "MLB · Coming Soon · Pace & Pitch",
  description: "The Pace & Pitch MLB desk is locked and coming soon.",
};

export default function MlbLockedPage() {
  if (!mlbIsLocked()) redirect("/");
  return <MlbComingSoon />;
}
