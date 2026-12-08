import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { ogFonts, SAFFRON, ShareCard } from "@/lib/og";
import { CATEGORIES, cityName, type CategorySlug } from "@/lib/site";

export const alt = "A city guide on Nukkad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card for a city category page, e.g. "Food trucks & street food in Bareilly". No API call: it only needs the URL. */
export default async function OgImage({ params }: { params: Promise<{ city: string; category: string }> }) {
  const { city, category } = await params;
  const f = await ogFonts();
  const cat = category in CATEGORIES ? CATEGORIES[category as CategorySlug] : null;
  const name = cityName(city);
  const events = category === "events";
  return new ImageResponse(
    (
      <ShareCard
        f={f}
        theme={events ? { from: "#3A0CA3", to: "#F72585" } : cat === CATEGORIES.turfs ? { from: "#38B000", to: "#007200" } : SAFFRON}
        eyebrow={`${BRAND.name} · ${name}`}
        emoji={events ? "🎉" : (cat?.emoji ?? "📍")}
        title={events ? "Events this week" : (cat?.title ?? `What's on in ${name}`)}
        subtitle={`in ${name}`}
        footer="Updated daily"
      />
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
