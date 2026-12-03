import { BRAND } from "./brand";

/** Public address of the web app, used for canonical links, the sitemap and share previews. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://nukkad.anmolbisht.com").replace(/\/$/, "");
// Brand + city first: people search "nukkad bareilly", and several local shops share the name.
export const SITE_TITLE = `${BRAND.name} ${BRAND.city}: food trucks, deals, turf booking & events`;
export const SITE_DESCRIPTION =
  `What's on in ${BRAND.city} right now: food trucks parked tonight, new shops opening, QR deals, turf and court booking, tournaments and events. Free, in English and Hindi.`;

/** Categories that get their own landing page per city: /bareilly/food-trucks etc. */
export const CATEGORIES = {
  "food-trucks": { kinds: ["food_truck", "street_stall"], title: "Food trucks & street food", h1: "Food trucks & street food in", blurb: "Momos, rolls, chaat and chai. Follow a truck to know where it's parked tonight.", emoji: "🚚" },
  cafes: { kinds: ["cafe", "bakery"], title: "Cafés & bakeries", h1: "Cafés & bakeries in", blurb: "Coffee, cakes and hangout spots, with deals you can claim on your phone.", emoji: "☕" },
  restaurants: { kinds: ["restaurant"], title: "Restaurants", h1: "Restaurants in", blurb: "Places to eat, with this week's deals and directions.", emoji: "🍛" },
  shops: { kinds: ["shop"], title: "Shops", h1: "Local shops in", blurb: "Local shops with deals you can claim and show at the counter.", emoji: "🛍️" },
  turfs: { kinds: ["sports_venue"], title: "Turfs & courts to book", h1: "Book turfs & courts in", blurb: "Box cricket, football and pickleball. See free slots for the week and book in a few taps.", emoji: "🏏" },
} as const;
export type CategorySlug = keyof typeof CATEGORIES;
