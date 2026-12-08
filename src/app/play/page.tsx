import type { Metadata } from "next";
import PlayHome from "@/components/play/PlayHome";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: `Book turfs & courts in ${BRAND.city}`,
  description: `Box cricket, football, pickleball and badminton in ${BRAND.city}. See free slots, book in a few taps, pay at the venue, or join an open game.`,
  path: "/play",
});

export default function PlayPage() {
  return <PlayHome />;
}
