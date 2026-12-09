import type { MetadataRoute } from "next";
import { API_URL } from "@/lib/api";
import { CATEGORIES, SITE_URL } from "@/lib/site";

type Data = {
  businesses: { slug: string; kind: string; updatedAt?: string }[];
  events: { slug: string; updatedAt?: string }[];
  tournaments: { slug: string; updatedAt?: string }[];
  cities: string[];
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const d: Data = await fetch(`${API_URL}/api/sitemap`, { next: { revalidate: 3600 } })
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null) ?? { businesses: [], events: [], tournaments: [], cities: ["bareilly"] };
  const at = (s?: string) => (s ? new Date(s) : new Date());
  const u = (p: string) => `${SITE_URL}${p}`;
  return [
    { url: u("/"), changeFrequency: "daily", priority: 1 },
    { url: u("/pulse"), changeFrequency: "hourly", priority: 0.9 },
    { url: u("/near"), changeFrequency: "daily", priority: 0.8 },
    { url: u("/play"), changeFrequency: "daily", priority: 0.8 },
    { url: u("/tournaments"), changeFrequency: "daily", priority: 0.7 },
    { url: u("/creators"), changeFrequency: "weekly", priority: 0.4 },
    { url: u("/list"), changeFrequency: "monthly", priority: 0.6 },
    ...["/contact", "/privacy", "/terms", "/refund"].map((p) => ({ url: u(p), changeFrequency: "yearly" as const, priority: 0.2 })),
    ...d.cities.flatMap((c) => [
      { url: u(`/${c}/events`), changeFrequency: "daily" as const, priority: 0.7 },
      ...Object.keys(CATEGORIES).map((cat) => ({ url: u(`/${c}/${cat}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ]),
    ...d.businesses.map((b) => ({ url: u(b.kind === "sports_venue" ? `/play/${b.slug}` : `/b/${b.slug}`), lastModified: at(b.updatedAt), changeFrequency: "daily" as const, priority: 0.7 })),
    ...d.events.map((e) => ({ url: u(`/events/${e.slug}`), lastModified: at(e.updatedAt), changeFrequency: "daily" as const, priority: 0.6 })),
    ...d.tournaments.map((t) => ({ url: u(`/tournaments/${t.slug}`), lastModified: at(t.updatedAt), changeFrequency: "daily" as const, priority: 0.6 })),
  ];
}
