import { ImageResponse } from "next/og";
import { LogoMark, logoFont } from "@/lib/og";

/** PNG app icons for the web app manifest: /icons/192, /icons/512, /icons/maskable-512. */
export async function GET(_req: Request, ctx: { params: Promise<{ size: string }> }) {
  const { size: raw } = await ctx.params;
  const maskable = raw.startsWith("maskable-");
  const size = Number(raw.replace("maskable-", ""));
  if (![192, 512].includes(size)) return new Response("Not found", { status: 404 });
  const font = await logoFont();
  return new ImageResponse(
    maskable ? (
      <div style={{ width: "100%", height: "100%", display: "flex", padding: size * 0.1, background: "#FF5A3D" }}>
        <LogoMark size={size * 0.8} font={!!font} />
      </div>
    ) : (
      <div style={{ width: "100%", height: "100%", display: "flex", borderRadius: size * 0.22, overflow: "hidden" }}>
        <LogoMark size={size} font={!!font} />
      </div>
    ),
    { width: size, height: size, fonts: font ? [{ name: "Mukta", data: font, weight: 800 }] : undefined, headers: { "cache-control": "public, max-age=604800, immutable" } }
  );
}
