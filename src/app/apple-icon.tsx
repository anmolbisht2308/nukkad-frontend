import { ImageResponse } from "next/og";
import { LogoMark, logoFont } from "@/lib/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default async function AppleIcon() {
  const font = await logoFont();
  return new ImageResponse(<LogoMark size={180} font={!!font} />, { ...size, fonts: font ? [{ name: "Mukta", data: font, weight: 800 }] : undefined });
}
