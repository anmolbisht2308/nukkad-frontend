import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { API_URL, isLive, type Business, type Event } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { kindLabel, whenIST } from "@/lib/format";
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
    <main className="mx-auto max-w-5xl px-5 pb-24 pt-28">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <nav aria-label="Breadcrumb" className="text-sm text-ink/60">
        <Link href="/" className="hover:underline">{BRAND.name}</Link> › <span>{p.city.name}</span>
      </nav>
      <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
        <span aria-hidden>{c.emoji}</span> {c.h1}
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-ink/70">{c.blurb}</p>

      {items.length === 0 ? (
        <div className="mt-10 rounded-3xl bg-white p-8 text-center">
          <p className="font-display text-2xl font-bold">Nothing listed here yet</p>
          <p className="mt-2 text-ink/60">Run one in {p.city.name}? Listing is free.</p>
          <Link href="/list" className="btn-primary mt-5 inline-block">List your business</Link>
        </div>
      ) : p.category === "events" ? (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {events.map((e) => (
            <li key={e._id}>
              <Link href={`/events/${e.slug}`} className="flex h-full gap-4 rounded-3xl bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-cream text-3xl" aria-hidden>{e.emoji}</span>
                <span className="min-w-0">
                  <span className="block font-display text-xl font-bold leading-tight">{e.title}</span>
                  <span className="mt-1 block text-sm text-ink/60">{whenIST(e.startsAt)}{e.venue ? ` · ${e.venue}` : ""}</span>
                  <span className="mt-1 block text-sm font-semibold">{e.price ? `₹${e.price}` : "Free"} · {e.rsvpCount} going</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {businesses.map((b) => (
            <li key={b._id}>
              <Link href={href(b)} className="flex h-full flex-col overflow-hidden rounded-3xl bg-white transition hover:-translate-y-0.5 hover:shadow-lg">
                <span className="relative grid h-28 place-items-center text-5xl" style={{ background: `linear-gradient(135deg, ${b.theme.from}, ${b.theme.to})` }} aria-hidden>
                  {b.emoji}
                  {isLive(b) && <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-white"><span className="live-dot" /> Live now</span>}
                </span>
                <span className="flex flex-1 flex-col p-5">
                  <span className="font-display text-xl font-bold leading-tight">{b.name}</span>
                  <span className="mt-1 text-sm text-ink/60">{kindLabel[b.kind]} · {b.area}</span>
                  {b.tagline && <span className="mt-2 text-sm text-ink/75">{b.tagline}</span>}
                  <span className="mt-auto pt-3 text-sm font-semibold">
                    {b.opening.status === "coming_soon" ? "⏳ Opening soon" : b.rating.count ? `★ ${b.rating.avg.toFixed(1)} · ${b.rating.count} verified` : "New on Nukkad"}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-14">
        <h2 className="font-display text-xl font-bold">More in {p.city.name}</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {others.map(([k, label]) => (
            <Link key={k} href={`/${p.city.slug}/${k}`} className="chip">{label}</Link>
          ))}
          <Link href="/pulse" className="chip">What&apos;s on tonight</Link>
          <Link href="/tournaments" className="chip">Tournaments</Link>
        </div>
      </section>
    </main>
  );
}

export default function CategoryPage({ params }: PageProps<"/[city]/[category]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[60vh] max-w-5xl animate-pulse bg-ink/5" />}>
      <Listing params={params} />
    </Suspense>
  );
}
