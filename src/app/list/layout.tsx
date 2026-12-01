import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "List your business for free",
  description: "Put your food truck, café, shop or turf on Nukkad for free. Post deals, go live and see exactly how many customers walked in.",
  alternates: { canonical: "/list" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
