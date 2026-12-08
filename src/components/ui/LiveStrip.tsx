"use client";

import type { Deal, Feed } from "@/lib/api";
import { BRAND } from "@/lib/brand";

/* The saffron strip that runs what is live in the city right now, from the real feed (never filler copy). */

export function liveLines(f: Feed) {
  const biz = (d: Deal) => (typeof d.business === "object" ? d.business : null);
  return [
    ...f.liveTrucks.map((b) => `${b.name} · live · ${b.live?.spot ?? b.area}`),
    ...f.deals.slice(0, 5).map((d) => `${d.title}${biz(d) ? ` at ${biz(d)!.name}` : ""}`),
    ...f.events.map((e) => (e.rsvpCount > 0 ? `${e.title}: ${e.rsvpCount} going` : e.title)),
    ...f.comingSoon.map((b) => `${b.name} opens soon in ${b.area}`),
  ];
}

export function LiveStrip({ lines }: { lines: string[] | undefined }) {
  const live = !!lines?.length;
  // with nothing in the feed, the strip lists what Nukkad does; it never claims something is live
  const items = live ? lines : [`${BRAND.name} ${BRAND.city}`, "Food trucks", "Deals", "Turf booking", "Tournaments", "Events"];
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
    <section aria-label={live ? "Happening in the city now" : `What's on ${BRAND.name}`} className="overflow-hidden border-y-2 border-ink bg-accent py-3 text-ink">
      <div className="marquee flex w-max hover:[animation-play-state:paused]">
        {row(false)}
        {row(true)}
      </div>
    </section>
  );
}

