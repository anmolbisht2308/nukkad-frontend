import { ImageResponse } from "next/og";
import { API_URL } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import type { TournamentDetail } from "@/lib/host";
import { cardDate, ogFonts, SAFFRON, ShareCard } from "@/lib/og";
import { rupees } from "@/lib/pay";

export const alt = "A tournament on Nukkad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Share card for a tournament: start date, prize and team spots left. */
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [d, f] = await Promise.all([
    fetch(`${API_URL}/api/host/tournaments/${encodeURIComponent(slug)}`, { next: { revalidate: 600 } })
      .then((r) => (r.ok ? (r.json() as Promise<TournamentDetail>) : null))
      .catch(() => null),
    ogFonts(),
  ]);
  const t = d?.tournament;
  const left = t ? Math.max(0, t.maxTeams - t.teamsCount) : 0;
  const footer = !t
    ? `Register your team on ${BRAND.name}`
    : t.status === "registration"
      ? left > 0
        ? `${left} team spot${left === 1 ? "" : "s"} left${t.entryFee ? ` · ${rupees(t.entryFee)} entry` : " · Free entry"}`
        : "All team spots taken"
      : t.status === "live"
        ? "Live scores on Nukkad"
        : "Results on Nukkad";
  return new ImageResponse(
    (
      <ShareCard
        f={f}
        theme={t?.theme ?? SAFFRON}
        eyebrow={`${BRAND.name} · ${t ? (t.venue?.name ?? t.venueName ?? "Tournament") : `Tournaments in ${BRAND.city}`}`}
        emoji={t?.emoji ?? "🏆"}
        title={t?.title ?? "Tournaments"}
        subtitle={t ? `Starts ${cardDate(t.startsAt)}` : undefined}
        badge={t?.prizes[0] ? `🏆 ${t.prizes[0]}` : null}
        footer={footer}
      />
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
