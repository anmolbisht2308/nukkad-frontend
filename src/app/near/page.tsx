import type { Metadata } from "next";
import Near from "@/components/near/Near";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: `Near me in ${BRAND.city}: food trucks, cafés and turfs around you`,
  description: `Find food trucks parked right now, cafés and turfs near you in ${BRAND.city}, nearest first, with walking time and directions. Your location stays on your phone.`,
  path: "/near",
});

export default function NearPage() {
  return <Near />;
}
