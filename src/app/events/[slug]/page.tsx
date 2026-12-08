import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import EventView from "@/components/host/EventView";
import { API_URL } from "@/lib/api";
import { whenIST } from "@/lib/format";
import type { EventDetail } from "@/lib/host";
import { rupees } from "@/lib/pay";
import { pageMeta } from "@/lib/site";

async function load(slug: string): Promise<EventDetail | null> {
  const res = await fetch(`${API_URL}/api/host/events/${encodeURIComponent(slug)}`, { cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

export async function generateMetadata({ params }: PageProps<"/events/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const d = await load(slug).catch(() => null);
  if (!d) return { title: "Not found", robots: { index: false } };
  const e = d.event;
  const description = [`${whenIST(e.startsAt)}${e.venue ? ` at ${e.venue}` : ""}.`, e.price ? `${rupees(e.price)} entry.` : "Free entry.", e.description ?? ""].filter(Boolean).join(" ");
  return pageMeta({ title: e.title, description, path: `/events/${e.slug}`, ownImage: true });
}

async function Content({ params }: { params: PageProps<"/events/[slug]">["params"] }) {
  const { slug } = await params;
  const d = await load(slug);
  if (!d) notFound();
  return <EventView initial={d} />;
}

export default function EventPage({ params }: PageProps<"/events/[slug]">) {
  return (
    <Suspense
      fallback={
        <main className="page" aria-busy="true">
          <div className="skeleton h-4 w-24" />
          <div className="skeleton mt-4 h-9 w-2/3 max-w-md" />
          <div className="skeleton mt-3 h-4 w-1/2 max-w-sm" />
          <div className="mt-8 grid gap-10 md:grid-cols-[minmax(0,1fr)_18rem] lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="skeleton h-72" />
            <div className="skeleton hidden h-56 md:block" />
          </div>
        </main>
      }
    >
      <Content params={params} />
    </Suspense>
  );
}
