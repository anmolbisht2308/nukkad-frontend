"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MissingBusiness } from "./MissingBusiness";

/**
 * The site-wide 404 page. Unknown /b/<slug> links are answered with a real 404 by the proxy, but a listing that is
 * still waiting for approval also looks unknown to the public: its owner and admins still get the preview here.
 */
export function NotFoundSwitch({ children }: { children: ReactNode }) {
  const [slug, setSlug] = useState<string | null>(null);
  useEffect(() => {
    const m = /^\/b\/([^/]+)\/?$/.exec(window.location.pathname);
    if (!m) return;
    let s: string | null = null;
    try {
      s = decodeURIComponent(m[1]);
    } catch {}
    if (s) void Promise.resolve().then(() => setSlug(s));
  }, []);
  return slug ? <MissingBusiness slug={slug} /> : <>{children}</>;
}
