import { ImageResponse } from "next/og";
import { API_URL } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { eventTheme, type EventDetail } from "@/lib/host";
import { cardDate, ogFonts, SAFFRON, ShareCard } from "@/lib/og";
import { rupees } from "@/lib/pay";

export const alt = "An event on Nukkad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card for an event: date, venue and price. */
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [d, f] = await Promise.all([
    fetch(`${API_URL}/api/host/events/${encodeURIComponent(slug)}`, { next: { revalidate: 600 } })
      .then((r) => (r.ok ? (r.json() as Promise<EventDetail>) : null))
      .catch(() => null),
    ogFonts(),
  ]);
  const e = d?.event;
  return new ImageResponse(
    (
      <ShareCard
        f={f}
        theme={(e && eventTheme[e.kind]) ?? SAFFRON}
        eyebrow={`${BRAND.name} · ${e?.venue ?? `Events in ${BRAND.city}`}`}
        emoji={e?.emoji ?? "🎉"}
        title={e?.title ?? "Events this week"}
        subtitle={e ? cardDate(e.startsAt) : undefined}
        badge={e ? (e.price ? `${rupees(e.price)} entry` : "Free entry") : null}
        footer={`Say "I'm in" on ${BRAND.name}`}
      />
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
