import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import BusinessView from "@/components/business/BusinessView";
import { API_URL, type Business, type Deal } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { kindLabel } from "@/lib/format";
import { SITE_URL } from "@/lib/site";

type Data = { business: Business; deals: Deal[] };

async function load(slug: string): Promise<Data | null> {
  const res = await fetch(`${API_URL}/api/businesses/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

const describe = (b: Business) =>
  [b.tagline, `${kindLabel[b.kind]} in ${b.area}, ${BRAND.city}.`, b.hours ? `Open ${b.hours}.` : "", "Deals, directions and live updates on Nukkad."].filter(Boolean).join(" ");

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug).catch(() => null);
  if (!d) return { title: "Not found", robots: { index: false } };
  const b = d.business;
  const title = `${b.name}, ${b.area}`;
  return {
    title,
    description: describe(b),
    alternates: { canonical: `/b/${b.slug}` },
    openGraph: { type: "website", title: `${b.name} · ${BRAND.name}`, description: describe(b), url: `/b/${b.slug}` },
    twitter: { card: "summary_large_image", title: `${b.name} · ${BRAND.name}`, description: describe(b) },
  };
}

const SCHEMA_TYPE: Record<Business["kind"], string> = {
  food_truck: "FoodEstablishment",
  street_stall: "FoodEstablishment",
  cafe: "CafeOrCoffeeShop",
  restaurant: "Restaurant",
  bakery: "Bakery",
  shop: "Store",
  sports_venue: "SportsActivityLocation",
};

/** schema.org data so search engines understand the page: place, area, map pin, rating. */
function StructuredData({ business: b, deals }: Data) {
  const url = `${SITE_URL}/b/${b.slug}`;
  const data = {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPE[b.kind],
    "@id": url,
    name: b.name,
    url,
    description: b.description ?? b.tagline,
    ...(b.photo ? { image: b.photo.startsWith("http") ? b.photo : `${API_URL}${b.photo}` } : {}),
    ...(b.phone ? { telephone: `+91${b.phone}` } : {}),
    address: { "@type": "PostalAddress", streetAddress: b.address ?? b.area, addressLocality: BRAND.city, addressRegion: "Uttar Pradesh", addressCountry: "IN" },
    geo: { "@type": "GeoCoordinates", latitude: b.location.coordinates[1], longitude: b.location.coordinates[0] },
    priceRange: "₹".repeat(b.priceLevel || 1),
    ...(b.rating.count ? { aggregateRating: { "@type": "AggregateRating", ratingValue: b.rating.avg, reviewCount: b.rating.count, bestRating: 5 } } : {}),
    ...(deals.length
      ? { makesOffer: deals.slice(0, 5).map((x) => ({ "@type": "Offer", name: x.title, description: x.description, validThrough: x.endsAt, price: 0, priceCurrency: "INR" })) }
      : {}),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

async function Content({ params }: { params: PageProps<"/b/[slug]">["params"] }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  return (
    <>
      <StructuredData {...d} />
      <BusinessView business={d.business} deals={d.deals} />
    </>
  );
}

export default function BusinessPage({ params }: PageProps<"/b/[slug]">) {
  return (
    <Suspense fallback={<div className="h-[60vh] animate-pulse bg-ink/5" />}>
      <Content params={params} />
    </Suspense>
  );
}
