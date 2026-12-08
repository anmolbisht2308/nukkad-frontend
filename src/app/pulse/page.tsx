import type { Metadata } from "next";
import Pulse from "@/components/pulse/Pulse";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: `What's on in ${BRAND.city} tonight`,
  description: `Food trucks parked right now, deals to claim on your phone, shops opening soon and events in ${BRAND.city}. Updated through the day.`,
  path: "/pulse",
});

export default function PulsePage() {
  return <Pulse />;
}
