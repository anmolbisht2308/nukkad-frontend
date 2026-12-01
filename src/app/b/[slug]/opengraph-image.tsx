import { ImageResponse } from "next/og";
import { API_URL, type Business } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { kindLabel } from "@/lib/format";
import { LogoMark, ogFonts } from "@/lib/og";

export const alt = "A business on Nukkad";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The card WhatsApp, Instagram and Google show when someone shares a business page. */
export default async function OgImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [d, f] = await Promise.all([
    fetch(`${API_URL}/api/businesses/${encodeURIComponent(slug)}`, { next: { revalidate: 600 } })
      .then((r) => (r.ok ? (r.json() as Promise<{ business: Business; deals: { title: string }[] }>) : null))
      .catch(() => null),
    ogFonts(),
  ]);
  const b = d?.business;
  const theme = b?.theme ?? { from: "#FF7A1A", to: "#FF2E63" };
  const soon = b?.opening.status === "coming_soon" && b.opening.date;
  const badge = soon
    ? `Opening ${new Date(b!.opening.date!).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}`
    : d?.deals[0]
      ? `🎟️ ${d.deals[0].title}`
      : b?.rating.count
        ? `★ ${b.rating.avg.toFixed(1)} from ${b.rating.count} verified visits`
        : null;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 64, background: `linear-gradient(135deg, ${theme.from}, ${theme.to})`, color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 30, fontWeight: 700 }}>
          <div style={{ width: 56, height: 56, display: "flex", borderRadius: 16, overflow: "hidden", boxShadow: "0 6px 20px rgba(0,0,0,0.25)" }}>
            <LogoMark size={56} font={f.logo} />
          </div>
          {BRAND.name} · {b ? `${kindLabel[b.kind]} in ${b.area}` : BRAND.city}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div style={{ width: 200, height: 200, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 120, borderRadius: 48, background: "rgba(255,255,255,0.2)" }}>{b?.emoji ?? "📍"}</div>
          <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
            <span style={{ fontSize: b && b.name.length > 22 ? 76 : 100, fontWeight: 800, fontFamily: "Bricolage", lineHeight: 1, letterSpacing: -3 }}>{b?.name ?? BRAND.name}</span>
            {b?.tagline && <span style={{ marginTop: 18, fontSize: 36, opacity: 0.9 }}>{b.tagline.slice(0, 70)}</span>}
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 30 }}>
          {badge ? <span style={{ padding: "12px 26px", borderRadius: 999, background: "rgba(11,11,15,0.78)", fontWeight: 700 }}>{badge.slice(0, 60)}</span> : <span />}
          <span style={{ opacity: 0.85 }}>Follow · Deals · Directions</span>
        </div>
      </div>
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
