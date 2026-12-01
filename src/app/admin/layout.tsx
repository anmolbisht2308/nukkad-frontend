import type { Metadata } from "next";

export const metadata: Metadata = { title: "Listings to approve", robots: { index: false, follow: false } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
