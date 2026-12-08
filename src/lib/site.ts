import type { Metadata } from "next";
import { BRAND } from "./brand";

/** Public address of the web app, used for canonical links, the sitemap and share previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://nukkad.anmolbisht.com").replace(/\/$/, "");
// Brand + city first: people search "nukkad bareilly", and several local shops share the name.
export const SITE_TITLE = `${BRAND.name} ${BRAND.city}: food trucks, deals, turf booking & events`;
export const SITE_DESCRIPTION =
  `What's on in ${BRAND.city}: food trucks, new shops opening, QR deals, turf and court booking, tournaments and events. Free to use.`;

/** The one pricing line for merchants, used on the landing page and /list so they never disagree. */
export const MERCHANT_PRICE = { headline: "Free", detail: "for launch merchants", line: "Free for launch merchants." } as const;

/** Categories that get their own landing page per city: /bareilly/food-trucks etc. */
export const CATEGORIES = {
  "food-trucks": { kinds: ["food_truck", "street_stall"], title: "Food trucks & street food", h1: "Food trucks & street food in", blurb: "Momos, rolls, chaat and chai. Follow a truck to know where it's parked tonight.", emoji: "🚚" },
  cafes: { kinds: ["cafe", "bakery"], title: "Cafés & bakeries", h1: "Cafés & bakeries in", blurb: "Coffee, cakes and hangout spots, with deals you can claim on your phone.", emoji: "☕" },
  restaurants: { kinds: ["restaurant"], title: "Restaurants", h1: "Restaurants in", blurb: "Places to eat, with this week's deals and directions.", emoji: "🍛" },
  shops: { kinds: ["shop"], title: "Shops", h1: "Local shops in", blurb: "Local shops with deals you can claim and show at the counter.", emoji: "🛍️" },
  turfs: { kinds: ["sports_venue"], title: "Turfs & courts to book", h1: "Book turfs & courts in", blurb: "Box cricket, football and pickleball. See free slots for the week and book in a few taps.", emoji: "🏏" },
} as const;
export type CategorySlug = keyof typeof CATEGORIES;

/** "moradabad" → "Moradabad". Falls back to the launch city when a record has no city. */
export const cityName = (slug?: string | null) =>
  slug ? slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()) : BRAND.city;

/** Trim to a share-preview friendly length on a word boundary. */
export const clip = (s: string, n = 158) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`;
};

/** The site-wide share card (app/opengraph-image.tsx), for pages without a card of their own. */
const DEFAULT_OG = [{ url: "/opengraph-image", width: 1200, height: 630, alt: `${BRAND.name} ${BRAND.city}` }];

/**
 * Title, description, canonical and share-preview tags for one public page.
 * Every page needs its own: the root layout no longer sets a canonical or og:url, so nothing claims to be the home page.
 */
export function pageMeta({
  title,
  description,
  path,
  shareTitle,
  ownImage = false,
}: {
  title: string | { absolute: string };
  description: string;
  path: string;
  shareTitle?: string;
  /** true when the segment has its own opengraph-image file: an `images` entry here would win over it. */
  ownImage?: boolean;
}): Metadata {
  const share = shareTitle ?? (typeof title === "string" ? `${title} · ${BRAND.name}` : title.absolute);
  const desc = clip(description);
  return {
    title,
    description: desc,
    alternates: { canonical: path },
    openGraph: { type: "website", siteName: BRAND.name, locale: "en_IN", url: path, title: share, description: desc, ...(ownImage ? {} : { images: DEFAULT_OG }) },
    twitter: { card: "summary_large_image", title: share, description: desc },
  };
}

/**
 * Who people can reach, in ONE place. Fill these in before launch; every legal page, the footer and the
 * login sheet read from here. Left empty, the pages show a neutral line instead of a made-up address.
 * - supportEmail: e.g. "help@yourdomain.in"
 * - supportWhatsApp: 10-digit Indian mobile number, digits only, e.g. "98xxxxxxxx"
 * - grievanceOfficer: the person named under the DPDP Act 2023 for complaints (name, optionally role)
 * - operator: the person or business that runs Nukkad, as it should appear in the Terms
 */
export const CONTACT = {
  supportEmail: "",
  supportWhatsApp: "",
  grievanceOfficer: "",
  operator: "",
};

/** The site's own address without the scheme, used when no contact details are set yet. */
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");

/** Date the policy pages were last changed. Update it whenever their text changes. */
export const POLICY_UPDATED = "8 December 2026";
