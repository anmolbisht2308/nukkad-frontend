import type { Metadata } from "next";
import { BRAND } from "@/lib/brand";
import { pageMeta } from "@/lib/site";

export const metadata: Metadata = pageMeta({
  title: "List your business for free",
  description: `Put your food truck, café, shop or turf in ${BRAND.city} on ${BRAND.name} for free. Post deals, go live and see how many customers walked in.`,
  path: "/list",
  ownImage: true,
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
