import { NextResponse, type NextRequest } from "next/server";
import { API_URL } from "@/lib/api";
import { CATEGORIES } from "@/lib/site";

/*
 * Real 404s for unknown slugs.
 *
 * With Cache Components the page shell streams before a page can call notFound(), which fixes the status at 200
 * (a "soft 404"). The Next.js docs recommend checking the slug here instead, before rendering starts, and
 * rewriting to a path that matches no route so the not-found page is served with a 404 status.
 *
 * Checks are cheap: one small API GET, cached in memory (found: 5 min, missing: 1 min). If the API is slow
 * or down we let the request through and the page handles it as before (noindex not-found UI).
 */

const DETAIL: Record<string, (slug: string) => string> = {
  b: (s) => `/api/businesses/${s}`,
  play: (s) => `/api/play/venues/${s}`,
  events: (s) => `/api/host/events/${s}`,
  tournaments: (s) => `/api/host/tournaments/${s}`,
};

/** Real two-segment routes that are not /[city]/[category]. Anything else with two segments falls into
    /[city]/[category] (even /pulse/xyz), so it must name a live city and a known category. */
const isStatic = (first: string, second: string) => (first === "merchant" && second === "venue") || first === "icons";
const CATEGORY_SLUGS = new Set([...Object.keys(CATEGORIES), "events"]);
const MISSING = "/__not-found"; // matches no route, so Next renders app/not-found.tsx with status 404

const FOUND_TTL = 5 * 60_000;
const MISSING_TTL = 60_000;
const cache = new Map<string, { ok: boolean; until: number }>();

function remember(key: string, ok: boolean) {
  if (cache.size > 1000) cache.clear(); // keep memory bounded on a long-lived instance
  cache.set(key, { ok, until: Date.now() + (ok ? FOUND_TTL : MISSING_TTL) });
  return ok;
}

/** true = exists (or we couldn't tell), false = the API says 404. */
async function exists(path: string): Promise<boolean> {
  const hit = cache.get(path);
  if (hit && hit.until > Date.now()) return hit.ok;
  try {
    const res = await fetch(`${API_URL}${path}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (res.status === 404) return remember(path, false);
    return res.ok ? remember(path, true) : true;
  } catch {
    return true;
  }
}

let cities: { slugs: Set<string>; until: number } | null = null;
/** Cities with public pages. null = unknown (API down), so we don't 404 anything. */
async function liveCities(): Promise<Set<string> | null> {
  if (cities && cities.until > Date.now()) return cities.slugs;
  try {
    const res = await fetch(`${API_URL}/api/cities`, { signal: AbortSignal.timeout(2500), cache: "no-store" });
    if (!res.ok) return null;
    const d = (await res.json()) as { cities: { slug: string; status: string }[] };
    cities = { slugs: new Set(d.cities.filter((c) => c.status !== "coming_soon").map((c) => c.slug)), until: Date.now() + 60 * 60_000 };
    return cities.slugs;
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const parts = req.nextUrl.pathname.split("/").filter(Boolean);
  if (parts.length !== 2) return NextResponse.next();
  const [first, second] = parts;
  if (first.startsWith("_") || first.includes(".")) return NextResponse.next();

  let found = true;
  if (first in DETAIL) {
    let slug: string;
    try {
      slug = decodeURIComponent(second);
    } catch {
      found = false;
      slug = "";
    }
    if (found) found = await exists(DETAIL[first](encodeURIComponent(slug)));
  } else if (!isStatic(first, second)) {
    if (!CATEGORY_SLUGS.has(second)) found = false;
    else {
      const live = await liveCities();
      found = !live || live.has(first);
    }
  }
  return found ? NextResponse.next() : NextResponse.rewrite(new URL(MISSING, req.url));
}

export const config = {
  // two-segment page URLs only; static files, images and Next internals never reach the proxy
  matcher: ["/((?!_next/|api/)[^/.]+)/([^/.]+)"],
};
