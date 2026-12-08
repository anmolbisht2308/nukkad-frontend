import type { NextConfig } from "next";

/* Security headers for every page. Camera is kept for our own pages (QR scanning at the counter is planned),
   and location for "go live at my GPS spot"; everything else that can be framed or sniffed is shut. */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), geolocation=(self), microphone=(), usb=()" },
];

/* Cloudflare Workers build only (npm run cf:build sets NUKKAD_CF=1). OpenNext can't yet resume Cache Components'
   partial prerenders (React tree mismatch, opennextjs-cloudflare#1318), so visitors would get a client-rendered page.
   Treating every user agent like a share bot makes Next render the whole page on the server instead. Remove once
   OpenNext supports Cache Components. */
const cloudflare = process.env.NUKKAD_CF === "1";

const nextConfig: NextConfig = {
  cacheComponents: true,
  ...(cloudflare ? { htmlLimitedBots: /./ } : {}),
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
