import type { Metadata } from "next";
import { Suspense } from "react";

export const metadata: Metadata = { title: `Venue calendar`, robots: { index: false } };

// The calendar reads "today" (IST) while rendering, so render it per request rather than at build time.
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="page"><div className="skeleton h-96 rounded-lg" /></div>}>{children}</Suspense>;
}
