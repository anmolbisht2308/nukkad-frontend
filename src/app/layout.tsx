import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { Mukta, Plus_Jakarta_Sans, Rozha_One } from "next/font/google";
import { AuthProvider } from "@/components/Auth";
import { Header } from "@/components/Header";
import { SiteFooter } from "@/components/SiteFooter";
import { Tracker } from "@/components/Tracker";
import { CouponProvider } from "@/components/ui/Coupon";
import { Toaster } from "@/components/ui/Toast";
import { CityProvider } from "@/components/City";
import { LangProvider } from "@/components/Lang";
import { BRAND } from "@/lib/brand";
import { SITE_DESCRIPTION, SITE_TITLE, SITE_URL } from "@/lib/site";
import "./globals.css";
import Script from "next/script";

// Rozha One: a high-contrast poster face from an Indian type foundry, with Latin and Devanagari drawn together,
// the voice of hand-painted shop signs. Used only for titles and the landing poster type.
const display = Rozha_One({ variable: "--nf-display", subsets: ["latin", "devanagari"], weight: "400", display: "swap" });
const body = Plus_Jakarta_Sans({ variable: "--nf-body", subsets: ["latin"], display: "swap" });
// Hindi glyphs only: never preloaded, the browser fetches it the first time Devanagari text appears
const deva = Mukta({ variable: "--nf-deva", subsets: ["devanagari"], weight: ["400", "600", "700"], display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_TITLE, template: `%s · ${BRAND.name}` },
  description: SITE_DESCRIPTION,
  applicationName: BRAND.name,
  keywords: [`${BRAND.city} food trucks`, `things to do in ${BRAND.city}`, `turf booking ${BRAND.city}`, `box cricket ${BRAND.city}`, `${BRAND.city} deals`, `new shops in ${BRAND.city}`, `${BRAND.city} events`, "Nukkad"],
  // No canonical or og:url here: every page sets its own (see pageMeta in lib/site.ts), so child pages never claim to be the home page.
  openGraph: { type: "website", siteName: BRAND.name, locale: "en_IN", title: SITE_TITLE, description: SITE_DESCRIPTION },
  twitter: { card: "summary_large_image", title: SITE_TITLE, description: SITE_DESCRIPTION },
  formatDetection: { telephone: false },
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ? { verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION } } : {}),
};

export const viewport: Viewport = { themeColor: "#0B0B0F", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${deva.variable} antialiased`}>
      <body className="pb-[calc(4rem+env(safe-area-inset-bottom))] md:pb-0">
        <LangProvider>
        <AuthProvider>
          <CityProvider>
          <CouponProvider>
            {/* Header reads the pathname, which suspends on dynamic routes like /b/[slug] */}
            <Suspense fallback={<div className="fixed inset-x-0 top-0 z-50 h-16" />}>
              <Header />
            </Suspense>
            {children}
            <SiteFooter />
            {/* reads the pathname, so it sits in its own boundary like the header */}
            <Suspense fallback={null}>
              <Tracker />
            </Suspense>
            <Toaster />
          </CouponProvider>
          </CityProvider>
        </AuthProvider>
        </LangProvider>
        <Script src="https://ginti.anmolbisht.workers.dev/g.js" strategy="afterInteractive" />
      </body>
    </html>
  );
}
