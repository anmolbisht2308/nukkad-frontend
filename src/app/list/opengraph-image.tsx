import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { ogFonts, ShareCard } from "@/lib/og";

export const alt = `List your business on ${BRAND.name}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card for /list, the page merchants get sent to on WhatsApp. */
export default async function OgImage() {
  const f = await ogFonts();
  return new ImageResponse(
    (
      <ShareCard
        f={f}
        theme={{ from: "#F2B705", to: "#FF7A1A" }}
        eyebrow={`${BRAND.name} ${BRAND.city} · For shops and food trucks`}
        emoji="🛍️"
        title="List your business free"
        subtitle="Go live, post deals, see who walked in"
        badge="Free for launch merchants"
      />
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
