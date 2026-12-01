import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/brand";
import { SITE_DESCRIPTION } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${BRAND.name}: ${BRAND.city}, live`,
    short_name: BRAND.name,
    description: SITE_DESCRIPTION,
    start_url: "/pulse",
    scope: "/",
    display: "standalone",
    background_color: "#FFF7EC",
    theme_color: "#0B0B0F",
    lang: "en-IN",
    categories: ["food", "lifestyle", "sports", "shopping"],
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "What's on tonight", url: "/pulse" },
      { name: "Book a turf", url: "/play" },
      { name: "My coupons", url: "/me" },
    ],
  };
}
