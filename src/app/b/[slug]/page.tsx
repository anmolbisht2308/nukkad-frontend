import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import BusinessView from "@/components/business/BusinessView";
import { API_URL, type Business, type Deal } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { kindLabel } from "@/lib/format";
import { cityName, pageMeta, SITE_URL } from "@/lib/site";

type Data = { business: Business; deals: Deal[] };

async function load(slug: string): Promise<Data | null> {
  const res = await fetch(`${API_URL}/api/businesses/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

/** "DD Puram, Bareilly"; areas that already name their city ("Civil Lines, Moradabad") are left alone. */
const place = (b: Business) => {
  const city = cityName(b.city);
  return b.area.toLowerCase().includes(city.toLowerCase()) ? b.area : `${b.area}, ${city}`;
};

const sentence = (s?: string) => (s ? s.trim().replace(/[.!?…]?$/, (m) => m || ".") : "");

const describe = (b: Business) =>
  [sentence(b.tagline), `${kindLabel[b.kind]} in ${place(b)}.`, b.hours ? `Open ${b.hours}.` : "", `Deals, directions and live updates on ${BRAND.name}.`].filter(Boolean).join(" ");

export async function generateMetadata({ params }: PageProps<"/b/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug).catch(() => null);
  if (!d) return { title: "Not found", robots: { index: false } };
  const b = d.business;
  return pageMeta({ title: `${b.name}, ${b.area}`, description: describe(b), path: `/b/${b.slug}`, shareTitle: `${b.name} · ${BRAND.name}`, ownImage: true });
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
    address: { "@type": "PostalAddress", streetAddress: b.address ?? b.area, addressLocality: cityName(b.city), addressRegion: "Uttar Pradesh", addressCountry: "IN" },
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

/** Shaped like the page: header row, actions, then a few list rows. */
function BusinessSkeleton() {
  return (
    <main className="page" aria-busy="true" aria-label="Loading">
      <div className="skeleton mb-4 h-4 w-40" />
      <div className="flex items-start gap-4">
        <div className="skeleton size-14 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="skeleton h-7 w-2/3 max-w-sm" />
          <div className="skeleton h-4 w-1/2 max-w-xs" />
          <div className="skeleton h-4 w-1/3 max-w-[10rem]" />
        </div>
      </div>
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-x-10">
        <div className="space-y-3 lg:col-start-2 lg:row-start-1">
          <div className="skeleton h-10 w-full" />
          <div className="skeleton h-14 w-full" />
        </div>
        <div className="space-y-4 lg:col-start-1 lg:row-start-1">
          <div className="skeleton h-28 w-full rounded-lg" />
          {[0, 1].map((i) => (
            <div key={i} className="flex items-center gap-3">
              <div className="flex-1 space-y-2">
                <div className="skeleton h-4 w-3/5" />
                <div className="skeleton h-3 w-2/5" />
              </div>
              <div className="skeleton h-10 w-20" />
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function BusinessPage({ params }: PageProps<"/b/[slug]">) {
  return (
    <Suspense fallback={<BusinessSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
