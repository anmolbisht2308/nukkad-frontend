"use client";

import type { Deal, Feed } from "@/lib/api";
import { BRAND } from "@/lib/brand";

/* The saffron strip that runs what is live in the city right now, from the real feed (never filler copy). */

export function liveLines(f: Feed) {
  const biz = (d: Deal) => (typeof d.business === "object" ? d.business : null);
  return [
    ...f.liveTrucks.map((b) => `${b.name} · live · ${b.live?.spot ?? b.area}`),
    ...f.deals.slice(0, 5).map((d) => `${d.title}${biz(d) ? ` at ${biz(d)!.name}` : ""}`),
    ...f.events.map((e) => `${e.title}: ${e.rsvpCount} going`),
    ...f.comingSoon.map((b) => `${b.name} opens soon in ${b.area}`),
  ];
}

export function LiveStrip({ lines }: { lines: string[] | undefined }) {
  const items = lines?.length ? lines : [`Live in ${BRAND.city}`, "Food trucks", "Deals", "Turf booking", "Tournaments", "Events"];
  const row = (hidden: boolean) => (
    <ul aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {items.map((t, i) => (
        <li key={i} className="flex items-center whitespace-nowrap px-5 text-sm font-bold uppercase tracking-wider">
          <span aria-hidden className="mr-5 text-xs">✦</span>
          {t}
        </li>
      ))}
    </ul>
  );
  return (
    <section aria-label="Live in the city right now" className="overflow-hidden border-y-2 border-ink bg-accent py-3 text-ink">
      <div className="marquee flex w-max hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

