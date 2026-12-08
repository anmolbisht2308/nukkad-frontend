import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import BookingView from "@/components/play/BookingView";
import { API_URL } from "@/lib/api";
import { rupees } from "@/lib/pay";
import { SPORT_META, type Court, type Venue } from "@/lib/play";
import { cityName, pageMeta } from "@/lib/site";

type Data = { venue: Venue; courts: Court[] };

async function load(slug: string): Promise<Data | null> {
  const res = await fetch(`${API_URL}/api/play/venues/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

export async function generateMetadata({ params }: PageProps<"/play/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug).catch(() => null);
  if (!d) return { title: "Not found", robots: { index: false } };
  return pageMeta({ title: `Book ${d.venue.name}, ${d.venue.area}`, description: describe(d), path: `/play/${d.venue.slug}`, shareTitle: `Book ${d.venue.name} · ${d.venue.area}`, ownImage: true });
}

/** "Box cricket and football in DD Puram, Bareilly. From ₹600/hr. …" */
function describe({ venue: v, courts }: Data) {
  const sports = [...new Set(courts.map((c) => SPORT_META[c.sport]?.label).filter(Boolean))];
  const from = courts.length ? Math.min(...courts.map((c) => c.pricePerHour)) : 0;
  const what = sports.length ? sports.join(", ").replace(/, ([^,]*)$/, " and $1") : "Courts";
  return [
    v.tagline ? `${v.tagline.replace(/[.!]?$/, ".")}` : "",
    `${what} in ${v.area}, ${cityName(v.city)}.`,
    from ? `From ${rupees(from)}/hr.` : "",
    "See free slots for the week and book on Nukkad.",
  ]
    .filter(Boolean)
    .join(" ");
}

async function Content({ params }: { params: PageProps<"/play/[slug]">["params"] }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  return <BookingView venue={d.venue} courts={d.courts} />;
}

/** Shaped like the booking page: header, day strip, slot grid. */
function VenueSkeleton() {
  return (
    <main className="page" aria-busy="true">
      <div className="skeleton h-5 w-24" />
      <div className="mt-4 flex gap-4">
        <div className="skeleton size-14 shrink-0" />
        <div className="flex-1 space-y-2 pt-1">
          <div className="skeleton h-7 w-2/3 max-w-xs" />
          <div className="skeleton h-4 w-1/2 max-w-sm" />
        </div>
      </div>
      <div className="mt-10 grid max-w-2xl grid-cols-7 gap-2">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="skeleton h-14" />
        ))}
      </div>
      <div className="mt-8 grid max-w-2xl grid-cols-3 gap-2 sm:grid-cols-4">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="skeleton h-[3.75rem]" />
        ))}
      </div>
    </main>
  );
}

export default function VenuePage({ params }: PageProps<"/play/[slug]">) {
  return (
    <Suspense fallback={<VenueSkeleton />}>
      <Content params={params} />
    </Suspense>
  );
}
