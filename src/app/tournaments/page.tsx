import type { Metadata } from "next";
import TournamentList from "@/components/host/TournamentList";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: `Tournaments in ${BRAND.city}`,
  description: `Box cricket cups, pickleball leagues and football 7s in ${BRAND.city}. Register your team and follow live scores.`,
  path: "/tournaments",
});

export default function TournamentsPage() {
  return <TournamentList />;
}
