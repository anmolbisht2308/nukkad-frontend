import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";
import { LogoMark, ogFonts } from "@/lib/og";

export const alt = `${BRAND.name}: what's on in ${BRAND.city} tonight`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OgImage() {
  const f = await ogFonts();
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "radial-gradient(circle at 80% 0%, #3b1d4a, #0B0B0F 60%)", color: "#FFF7EC" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div style={{ width: 84, height: 84, display: "flex", borderRadius: 22, overflow: "hidden" }}>
            <LogoMark size={84} font={f.logo} />
          </div>
          <span style={{ fontSize: 48, fontWeight: 800, fontFamily: "Bricolage" }}>{BRAND.name}</span>
          <span style={{ marginLeft: 12, display: "flex", alignItems: "center", gap: 12, padding: "8px 20px", borderRadius: 999, background: "rgba(46,230,166,0.15)", color: "#2EE6A6", fontSize: 26 }}>
            <span style={{ width: 14, height: 14, borderRadius: 999, background: "#2EE6A6" }} />
            Live in {BRAND.city}
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 112, fontWeight: 800, fontFamily: "Bricolage", letterSpacing: -4, lineHeight: 1 }}>Your city, live.</span>
          <span style={{ marginTop: 24, fontSize: 36, color: "rgba(255,247,236,0.75)", maxWidth: 950 }}>🚚 Food trucks tonight · 🎟️ Deals · 🏏 Turf booking · 🏆 Tournaments · 🎉 Events</span>
        </div>
      </div>
    ),
    { ...size, emoji: "twemoji", fonts: f.fonts }
  );
}
