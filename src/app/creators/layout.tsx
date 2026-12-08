import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: `Hire local creators in ${BRAND.city}`,
  description: `Food, fitness and city creators in ${BRAND.city}. Shops hire them for a post, and a tracked Nukkad deal shows how many people actually walked in.`,
  path: "/creators",
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
