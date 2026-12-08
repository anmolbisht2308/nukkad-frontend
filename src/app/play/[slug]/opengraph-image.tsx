import { ImageResponse } from "next/og";
import { API_URL } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { ogFonts, SAFFRON, ShareCard } from "@/lib/og";
import { rupees } from "@/lib/pay";
import { SPORT_META, type Court, type Venue } from "@/lib/play";

export const alt = "A turf or court to book on Nukkad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card for a venue: name, area, sports and the lowest hourly price. */
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [d, f] = await Promise.all([
    fetch(`${API_URL}/api/play/venues/${encodeURIComponent(slug)}`, { next: { revalidate: 600 } })
      .then((r) => (r.ok ? (r.json() as Promise<{ venue: Venue; courts: Court[] }>) : null))
      .catch(() => null),
    ogFonts(),
  ]);
  const v = d?.venue;
  const courts = d?.courts ?? [];
  const from = courts.length ? Math.min(...courts.map((c) => c.pricePerHour)) : 0;
  const sports = [...new Set(courts.map((c) => SPORT_META[c.sport]?.label).filter(Boolean))].join(" · ");
  return new ImageResponse(
    (
      <ShareCard
        f={f}
        theme={v?.theme ?? SAFFRON}
        eyebrow={v ? `${BRAND.name} · Book a court in ${v.area}` : `${BRAND.name} · Book a turf`}
        emoji={v?.emoji ?? "🏏"}
        title={v?.name ?? "Book turfs & courts"}
        subtitle={sports || v?.tagline}
        badge={from ? `from ${rupees(from)}/hr` : null}
        footer="Free slots · Pay at venue"
      />
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
