import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { API_URL, isLive, type Business, type Event } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { kindLabel } from "@/lib/format";
import { DateBlock } from "@/components/pulse/Cards";
import { Icon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, PageHeader } from "@/components/ui/Primitives";
import { CATEGORIES, SITE_URL, type CategorySlug } from "@/lib/site";

/* City landing pages that answer searches like "food trucks in Bareilly" or "turf booking Bareilly":
   /bareilly/food-trucks, /bareilly/cafes, /bareilly/restaurants, /bareilly/shops, /bareilly/turfs, /bareilly/events */

type City = { slug: string; name: string; status: string };
type Page = { city: City; category: CategorySlug | "events" };

async function resolve(citySlug: string, category: string): Promise<Page | null> {
  if (!(category in CATEGORIES) && category !== "events") return null;
  const cities: City[] = await fetch(`${API_URL}/api/cities`, { next: { revalidate: 3600 } })
    .then((r) => r.json())
    .then((d) => d.cities)
    .catch(() => [{ slug: "bareilly", name: "Bareilly", status: "live" }]);
  const city = cities.find((c) => c.slug === citySlug && c.status !== "coming_soon");
  return city ? { city, category: category as Page["category"] } : null;
}

const copy = (p: Page) =>
  p.category === "events"
    ? { title: `Events in ${p.city.name} this week`, h1: `Events in ${p.city.name}`, blurb: "Run clubs, rides, food fests, night markets and meetups. Say “I'm in” with one tap.", emoji: "🎉" }
    : { ...CATEGORIES[p.category], title: `${CATEGORIES[p.category].title} in ${p.city.name}`, h1: `${CATEGORIES[p.category].h1} ${p.city.name}` };

export async function generateMetadata({ params }: PageProps<"/[city]/[category]">): Promise<Metadata> {
  const { city, category } = await params;
  const p = await resolve(city, category);
  if (!p) return { title: "Not found", robots: { index: false } };
  const c = copy(p);
  const path = `/${p.city.slug}/${p.category}`;
  return { title: c.title, description: `${c.blurb} Updated daily on ${BRAND.name}, ${p.city.name}'s city app.`, alternates: { canonical: path }, openGraph: { title: `${c.title} · ${BRAND.name}`, url: path } };
}

async function Listing({ params }: { params: PageProps<"/[city]/[category]">["params"] }) {
  const { city: citySlug, category } = await params;
  const p = await resolve(citySlug, category);
  if (!p) notFound();
  const c = copy(p);

  let businesses: Business[] = [];
  let events: Event[] = [];
  if (p.category === "events") {
    events = await fetch(`${API_URL}/api/events?when=upcoming&city=${p.city.slug}`, { cache: "no-store" }).then((r) => r.json()).then((d) => d.events ?? []).catch(() => []);
  } else {
    const lists = await Promise.all(
      CATEGORIES[p.category].kinds.map((k) =>
        fetch(`${API_URL}/api/businesses?kind=${k}&city=${p.city.slug}&limit=50`, { cache: "no-store" }).then((r) => r.json()).then((d) => (d.items ?? []) as Business[]).catch(() => [])
      )
    );
    // live trucks first, then the best rated, then the most followed
    businesses = lists.flat().sort((a, b) => Number(isLive(b)) - Number(isLive(a)) || b.rating.avg - a.rating.avg || b.followersCount - a.followersCount);
  }
  const href = (b: Business) => (b.kind === "sports_venue" ? `/play/${b.slug}` : `/b/${b.slug}`);
  const items = p.category === "events" ? events.map((e) => `/events/${e.slug}`) : businesses.map(href);

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: BRAND.name, item: SITE_URL },
        { "@type": "ListItem", position: 2, name: c.title, item: `${SITE_URL}/${p.city.slug}/${p.category}` },
      ],
    },
    { "@context": "https://schema.org", "@type": "ItemList", name: c.title, itemListElement: items.slice(0, 50).map((u, i) => ({ "@type": "ListItem", position: i + 1, url: `${SITE_URL}${u}` })) },
  ];

  const others = [...Object.entries(CATEGORIES).map(([k, v]) => [k, v.title] as const), ["events", "Events"] as const].filter(([k]) => k !== p.category);

  return (
    <main className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="mb-1 flex flex-wrap items-center gap-1 text-sm font-medium text-ink-3">
        <Link href="/" className="hover:text-ink hover:underline">{BRAND.name}</Link>
        <Icon name="chevronRight" size={14} />
        <Link href="/pulse" className="hover:text-ink hover:underline">{p.city.name}</Link>
        <Icon name="chevronRight" size={14} />
        <span aria-current="page" className="text-ink-2">{p.category === "events" ? "Events" : CATEGORIES[p.category].title}</span>
      </nav>
      <PageHeader
        title={c.h1}
        description={c.blurb}
      />

      {items.length === 0 ? (
        <EmptyState
          className="mt-8"
          icon={p.category === "events" ? "calendar" : "store"}
          title="Nothing listed here yet"
          body={p.category === "events" ? `No upcoming events in ${p.city.name} right now. Check back soon.` : `Run one in ${p.city.name}? Listing is free.`}
          action={p.category === "events" ? <Link href="/pulse" className="btn-secondary">See what&apos;s on</Link> : <Link href="/list" className="btn-primary">List your business</Link>}
        />
      ) : p.category === "events" ? (
        <section aria-labelledby="list-title" className="mt-8">
          <h2 id="list-title" className="mb-3 text-sm text-ink-3">
            <span className="tabular-nums">{events.length}</span> upcoming
          </h2>
          <ul className="divide-y divide-line border-y border-line">
            {events.map((e) => (
              <li key={e._id}>
                <Link href={`/events/${e.slug}`} className="-mx-2 flex items-center gap-3 rounded-md px-2 py-3 transition-colors hover:bg-subtle">
                  <DateBlock at={e.startsAt} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug text-ink">
                      <span aria-hidden className="mr-1">{e.emoji}</span>
                      {e.title}
                    </span>
                    {e.venue && <span className="block truncate text-sm text-ink-2">{e.venue}</span>}
                    <span className="block text-xs tabular-nums text-ink-3">
                      {e.price ? `₹${e.price}` : "Free"} · {e.rsvpCount} going
                    </span>
                  </span>
                  <Icon name="chevronRight" size={18} className="text-ink-3" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section aria-labelledby="list-title" className="mt-8">
          <h2 id="list-title" className="mb-3 text-sm text-ink-3">
            <span className="tabular-nums">{businesses.length}</span> {businesses.length === 1 ? "place" : "places"}
            {p.category === "food-trucks" ? " · live trucks first" : ""}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {businesses.map((b) => (
              <li key={b._id}>
                <Link href={href(b)} className="flex h-full items-start gap-3 rounded-lg border border-line bg-surface p-4 transition-colors hover:border-line-strong">
                  <BizAvatar b={{ emoji: b.emoji, theme: b.theme, photo: b.photo }} size={48} />
                  <span className="flex min-w-0 flex-1 flex-col self-stretch">
                    <span className="font-semibold leading-snug text-ink">{b.name}</span>
                    <span className="text-sm text-ink-2">{kindLabel[b.kind]} · {b.area}</span>
                    {b.tagline && <span className="mt-1 line-clamp-2 text-sm text-ink-3">{b.tagline}</span>}
                    <span className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5 text-xs">
                      {isLive(b) && (
                        <span className="badge-success">
                          <span className="live-dot mr-0.5" /> Live now
                        </span>
                      )}
                      {b.opening.status === "coming_soon" ? (
                        <span className="badge-accent">Opening soon</span>
                      ) : b.rating.count ? (
                        <span className="inline-flex items-center gap-1 text-ink-2">
                          <Icon name="star" size={13} fill="currentColor" className="text-accent" />
                          <span className="font-semibold tabular-nums text-ink">{b.rating.avg.toFixed(1)}</span>
                          <span className="text-ink-3">· {b.rating.count} verified</span>
                        </span>
                      ) : (
                        <span className="badge">New on {BRAND.name}</span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="more-title" className="mt-12 border-t border-line pt-8">
        <h2 id="more-title" className="section-title">More in {p.city.name}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {others.map(([k, label]) => (
            <Link key={k} href={`/${p.city.slug}/${k}`} className="chip min-h-10">{label}</Link>
          ))}
          <Link href="/pulse" className="chip min-h-10">What&apos;s on tonight</Link>
          <Link href="/tournaments" className="chip min-h-10">Tournaments</Link>
        </div>
      </section>
    </main>
  );
}

function ListingSkeleton() {
  return (
    <main className="page" aria-busy="true" aria-label="Loading">
      <div className="skeleton h-4 w-48" />
      <div className="skeleton mt-3 h-8 w-3/4 max-w-md" />
      <div className="skeleton mt-3 h-4 w-full max-w-xl" />
      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex gap-3 rounded-lg border border-line bg-surface p-4">
            <div className="skeleton size-12 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-2/3" />
              <div className="skeleton h-3 w-1/2" />
              <div className="skeleton h-3 w-4/5" />
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}

export default function CategoryPage({ params }: PageProps<"/[city]/[category]">) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <Listing params={params} />
    </Suspense>
  );
}
