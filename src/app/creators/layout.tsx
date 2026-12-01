import type { Metadata } from "next";

export const metadata: Metadata = { title: `Hire local creators` };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
