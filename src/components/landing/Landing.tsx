"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type Feed } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { useLang } from "@/components/Lang";
import { Icon, type IconName } from "@/components/ui/Icon";
import { ErrorState } from "@/components/ui/Primitives";

import { DeferredCity } from "./DeferredCity";

type Stats = { live: number; businesses: number; deals: number; events: number; waitlist: number };
type Item = { emoji: string; text: string; meta: string; href: string; live?: boolean };

/* Hero copy in both languages (the rest of the page is English for now). */
const HERO = {
  en: {
    live: (n: number) => `${n} food truck${n > 1 ? "s" : ""} live in ${BRAND.city} right now`,
    idle: `Live in ${BRAND.city}`,
    title: BRAND.tagline,
    pitch: BRAND.pitch,
    primary: "See what's on tonight",
    secondary: "List your business",
  },
  hi: {
    live: (n: number) => `${BRAND.city} में अभी ${n} फ़ूड ट्रक लाइव`,
    idle: `${BRAND.city} में लाइव`,
    title: "आपका शहर, लाइव।",
    pitch: "आज रात कहाँ फ़ूड ट्रक लगे हैं, इस हफ़्ते कौन-सी दुकानें खुल रही हैं, रन क्लब, राइड्स और गेम्स, सब एक मैप पर।",
    primary: "आज रात क्या है, देखें",
    secondary: "अपना बिज़नेस जोड़ें",
  },
};

/* ───────── Hero: the night city, one line, two actions ───────── */

function Hero({ stats }: { stats: Stats | null | undefined }) {
  const { lang } = useLang();
  const c = HERO[lang];
  const title = c.title.split(" ");
  const last = title.pop();
  return (
    <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-ink text-white">
      <div className="absolute inset-0 -z-10">
        <DeferredCity />
        {/* legibility scrims over the city, not decoration */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-ink/55 via-ink/10 to-ink" />
        <div className="pointer-events-none absolute inset-0 hidden bg-gradient-to-r from-ink/85 via-ink/40 to-transparent sm:block" />
      </div>
      <div className="fold-left mx-auto flex min-h-[max(34rem,88svh)] max-w-6xl flex-col justify-end px-4 pb-[calc(4rem+env(safe-area-inset-bottom)+2rem)] pt-[calc(3.5rem+env(safe-area-inset-top)+2rem)] sm:min-h-[max(36rem,80svh)] sm:justify-center sm:px-6 sm:pb-16 lg:px-8">
        <p className="inline-flex w-fit items-center gap-2 rounded-md border border-white/15 bg-ink/50 px-2.5 py-1 text-sm font-medium text-white/90 backdrop-blur-sm">
          <span className="live-dot" />
          {stats && stats.live > 0 ? c.live(stats.live) : c.idle}
        </p>
        <h1 id="hero-title" className="mt-5 max-w-3xl font-display text-7xl font-bold tracking-tight">
          {title.join(" ")} <span className="text-accent">{last}</span>
        </h1>
        <p className="mt-4 max-w-lg text-lg text-white/80">{c.pitch}</p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/pulse" className="btn-accent btn-lg w-full sm:w-auto">
            {c.primary}
            <Icon name="arrowRight" size={18} />
          </Link>
          <Link href="/list" className="btn btn-lg w-full border border-white/30 text-white hover:bg-white/10 sm:w-auto">
            {c.secondary}
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ───────── Right now: live stats strip + what's happening ───────── */

const STAT_LABELS: [keyof Stats, string][] = [
  ["businesses", "Places listed"],
  ["live", "Trucks live now"],
  ["deals", "Active deals"],
  ["events", "Upcoming events"],
];

function StatStrip({ stats }: { stats: Stats | null | undefined }) {
  if (stats === null) return null; // couldn't load: the list below still tells the story
  return (
    <dl className="grid grid-cols-2 rounded-lg border border-line bg-surface sm:grid-cols-4">
      {STAT_LABELS.map(([k, label], i) => (
        <div key={k} className={`px-4 py-4 sm:px-5 ${i % 2 ? "border-l border-line" : ""} ${i >= 2 ? "border-t border-line sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""}`}>
          <dt className="stat-label">{label}</dt>
          <dd className="mt-1">
            {stats === undefined ? <span className="skeleton block h-8 w-14" /> : <span className="stat-value">{stats[k].toLocaleString("en-IN")}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function feedItems(f: Feed): Item[] {
  const bizSlug = (d: Feed["deals"][number]) => (typeof d.business === "object" ? d.business.slug : null);
  return [
    ...f.liveTrucks.map((b) => ({ emoji: b.emoji, text: b.name, meta: `Live at ${b.live?.spot ?? b.area}`, href: `/b/${b.slug}`, live: true })),
    ...f.events.map((e) => ({ emoji: e.emoji, text: e.title, meta: `${e.rsvpCount} going${e.area ? ` · ${e.area}` : ""}`, href: `/events/${e.slug}` })),
    ...f.comingSoon.map((b) => ({ emoji: b.emoji, text: b.name, meta: `Opening soon in ${b.area}`, href: `/b/${b.slug}` })),
    ...f.deals.slice(0, 4).map((d) => ({
      emoji: typeof d.business === "object" ? d.business.emoji : "🎟️",
      text: d.title,
      meta: typeof d.business === "object" ? `Deal at ${d.business.name}` : "Deal",
      href: bizSlug(d) ? `/b/${bizSlug(d)}` : "/pulse",
    })),
  ].slice(0, 6);
}

function RightNow({ stats, feed, retry }: { stats: Stats | null | undefined; feed: Item[] | null | undefined; retry: () => void }) {
  return (
    <section aria-labelledby="now-title" className="py-12 sm:py-16">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="now-title" className="text-2xl font-semibold tracking-tight">
            Right now in {BRAND.city}
          </h2>
          <p className="mt-1 text-ink-2">Updated live from the trucks, shops and hosts on {BRAND.name}.</p>
        </div>
        <Link href="/pulse" className="link hidden shrink-0 items-center gap-1 text-sm sm:inline-flex">
          Open City Pulse <Icon name="arrowRight" size={15} />
        </Link>
      </div>

      <StatStrip stats={stats} />

      <div className="mt-6">
        {feed === undefined ? (
          <ul aria-busy="true" aria-label="Loading what's on" className="divide-y divide-line">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="flex items-center gap-3 py-3">
                <span className="skeleton size-10 shrink-0 rounded-md" />
                <span className="flex-1 space-y-1.5">
                  <span className="skeleton block h-4 w-1/2 max-w-xs" />
                  <span className="skeleton block h-3 w-1/3 max-w-[10rem]" />
                </span>
              </li>
            ))}
          </ul>
        ) : feed === null ? (
          <ErrorState message="Couldn't load what's on right now." onRetry={retry} />
        ) : feed.length === 0 ? (
          <p className="flex items-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-4 text-sm text-ink-2">
            <Icon name="clock" size={16} className="text-ink-3" />
            Quiet this minute. Trucks usually go live from 6 PM.
          </p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {feed.map((it, i) => (
              <li key={i}>
                <Link href={it.href} className="group flex min-h-14 items-center gap-3 py-2.5 transition-colors hover:bg-subtle/60 sm:px-2">
                  <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-md bg-subtle text-xl leading-none">
                    {it.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{it.text}</span>
                    <span className="flex items-start gap-1.5 text-sm text-ink-2">
                      {it.live && (
                        <>
                          <span aria-hidden className="live-dot mt-1.5" />
                          <span className="sr-only">Live now:</span>
                        </>
                      )}
                      {it.meta}
                    </span>
                  </span>
                  <Icon name="chevronRight" size={18} className="text-ink-3 transition-colors group-hover:text-ink" />
                </Link>
              </li>
            ))}
          </ul>
        )}
        <Link href="/pulse" className="btn-secondary mt-4 w-full sm:hidden">
          Open City Pulse
          <Icon name="arrowRight" size={16} />
        </Link>
      </div>
    </section>
  );
}

/* ───────── What Nukkad does: three short lines, not three cards ───────── */

const pillars: { icon: IconName; title: string; text: string; href: string; cta: string }[] = [
  { icon: "truck", title: "Eat", text: "Which food trucks are parked where tonight, what just opened, and the deals worth leaving home for.", href: "/pulse", cta: "See tonight's trucks" },
  { icon: "play", title: "Play", text: "Book turfs and courts by the hour, and join open games when your group is two players short.", href: "/play", cta: "Book a turf" },
  { icon: "calendar", title: "Go out", text: "Run clubs, cycling loops, night rides and food fests. RSVP, show up and meet your city.", href: "/pulse", cta: "See events" },
];

function WhatItDoes() {
  return (
    <section aria-labelledby="what-title" className="border-t border-line py-12 sm:py-16">
      <h2 id="what-title" className="max-w-xl text-2xl font-semibold tracking-tight">
        One app for everything happening on your <span className="text-accent-ink">nukkad</span>
      </h2>
      <ul className="mt-8 grid divide-y divide-line md:grid-cols-3 md:divide-x md:divide-y-0">
        {pillars.map((p) => (
          <li key={p.title} className="py-6 first:pt-0 last:pb-0 md:px-6 md:py-0 md:first:pl-0 md:last:pr-0">
            <span className="grid size-10 place-items-center rounded-md bg-accent-soft text-accent-ink">
              <Icon name={p.icon} size={20} />
            </span>
            <h3 className="mt-4 text-lg font-semibold">{p.title}</h3>
            <p className="mt-1 text-ink-2">{p.text}</p>
            <Link href={p.href} className="link mt-3 inline-flex min-h-10 items-center gap-1 text-sm">
              {p.cta} <Icon name="arrowRight" size={15} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ───────── For businesses: Grand Opening Pack, pay per walk-in ───────── */

const steps = [
  { when: "D-14", title: "Set up and shoot", text: "Free profile, pro photos and reels, a countdown page with a Notify me button." },
  { when: "D-7", title: "Build the buzz", text: "Teasers with local creators and an alert to everyone within 3–5 km." },
  { when: "D-3", title: "Reminders", text: "Everyone who tapped Notify me gets a nudge, plus early-bird coupons." },
  { when: "D-day", title: "Opening day", text: "First-100 coupons, live updates in the feed, check-in rewards and a pin on the city map." },
  { when: "D+7", title: "Reviews and repeats", text: "Verified reviews from real visitors and a second-visit coupon." },
  { when: "D+30", title: "Your results", text: "Footfall, coupons redeemed and cost per customer, in one report." },
];

function OpeningPack() {
  return (
    <section id="business" aria-labelledby="business-title" className="border-y border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1fr_1.15fr] md:gap-14 lg:px-8">
        <div className="md:sticky md:top-24 md:self-start">
          <p className="section-eyebrow">For shops, cafés and food trucks</p>
          <h2 id="business-title" className="mt-2 text-3xl font-semibold tracking-tight">
            The Grand Opening Pack
          </h2>
          <p className="mt-3 max-w-md text-ink-2">
            Opening something new in {BRAND.city}? We run your launch from two weeks before to a month after, and show you exactly how many customers walked in.
          </p>
          <div className="mt-6 rounded-lg border border-line bg-cream p-4 sm:p-5">
            <p className="stat-label">Pay only for results</p>
            <p className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <span className="text-3xl font-semibold tabular-nums tracking-tight">₹5–20</span>
              <span className="text-ink-2">per customer who redeems</span>
            </p>
            <p className="mt-2 text-sm text-ink-3">Free profile and live location for food trucks. Launch packs from ₹2,999.</p>
          </div>
          <Link href="/list" className="btn-primary btn-lg mt-6 w-full sm:w-auto">
            List your business free
            <Icon name="arrowRight" size={18} />
          </Link>
        </div>
        <div>
          <h3 className="section-eyebrow">How a launch runs</h3>
          <ol className="mt-3 divide-y divide-line border-t border-line">
            {steps.map((s) => (
              <li key={s.when} className="grid grid-cols-[4.25rem_1fr] gap-3 py-4 sm:grid-cols-[5rem_1fr]">
                <span className="pt-0.5 font-mono text-sm font-semibold text-accent-ink">{s.when}</span>
                <span>
                  <span className="block font-semibold">{s.title}</span>
                  <span className="mt-0.5 block text-ink-2">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ───────── Waitlist ───────── */

const roles = [
  { id: "foodie", label: "Foodie" },
  { id: "player", label: "Player" },
  { id: "business", label: "Business" },
  { id: "venue", label: "Venue" },
  { id: "organizer", label: "Organiser" },
] as const;

function Waitlist() {
  const [role, setRole] = useState<(typeof roles)[number]["id"]>("foodie");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<number | null>(null);
  const [err, setErr] = useState<string | null>(null);
  return (
    <section aria-labelledby="waitlist-title" className="mx-auto grid max-w-6xl gap-6 px-4 py-12 sm:px-6 sm:py-16 md:grid-cols-[1fr_1.15fr] md:gap-14 lg:px-8">
      <div>
        <h2 id="waitlist-title" className="text-3xl font-semibold tracking-tight">
          Be first in {BRAND.city}
        </h2>
        <p className="mt-2 max-w-md text-ink-2">Join the early list for launch-week deals, or to get your business on the map.</p>
      </div>
      <div className="panel p-4 sm:p-6">
        {done ? (
          <div role="status" className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-success-soft text-success">
              <Icon name="check" size={20} strokeWidth={2} />
            </span>
            <div>
              <p className="text-lg font-semibold">You&apos;re #{done.toLocaleString("en-IN")} on the list</p>
              <p className="mt-0.5 text-ink-2">We&apos;ll WhatsApp you before launch.</p>
            </div>
          </div>
        ) : (
          <form
            className="space-y-5"
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setErr(null);
              try {
                const r = await api<{ position: number }>("/api/waitlist", { body: { phone, name: name || undefined, role }, auth: false });
                setDone(r.position);
              } catch (e) {
                setErr((e as ApiError).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset>
              <legend className="label">I&apos;m a…</legend>
              <div className="flex flex-wrap gap-2">
                {roles.map((r) => (
                  <button type="button" key={r.id} aria-pressed={role === r.id} onClick={() => setRole(r.id)} className="chip min-h-10 px-3.5">
                    {r.label}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="wl-name" className="label">
                  Name <span className="font-normal text-ink-3">(optional)</span>
                </label>
                <input id="wl-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="input" />
              </div>
              <div>
                <label htmlFor="wl-phone" className="label">
                  WhatsApp number
                </label>
                <input
                  id="wl-phone"
                  required
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="10-digit number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-invalid={err ? true : undefined}
                  aria-describedby={err ? "wl-err" : undefined}
                  className={`input ${err ? "border-danger" : ""}`}
                />
                {err && (
                  <p id="wl-err" role="alert" className="field-error">
                    {err}
                  </p>
                )}
              </div>
            </div>
            <button disabled={busy} className="btn-primary btn-lg w-full">
              {busy ? "Joining…" : "Join the list"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}

export default function Landing() {
  // undefined = loading, null = couldn't load
  const [stats, setStats] = useState<Stats | null | undefined>(undefined);
  const [feed, setFeed] = useState<Item[] | null | undefined>(undefined);

  const fetchFeed = useCallback(
    () =>
      api<Feed>("/api/feed?when=week", { auth: false })
        .then((f) => setFeed(feedItems(f)))
        .catch(() => setFeed(null)),
    []
  );
  const retryFeed = () => {
    setFeed(undefined);
    fetchFeed();
  };

  useEffect(() => {
    api<Stats>("/api/stats", { auth: false })
      .then(setStats)
      .catch(() => setStats(null));
    fetchFeed();
  }, [fetchFeed]);

  return (
    <main>
      <Hero stats={stats} />
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <RightNow stats={stats} feed={feed} retry={retryFeed} />
        <WhatItDoes />
      </div>
      <OpeningPack />
      <Waitlist />
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 pb-[calc(4rem+env(safe-area-inset-bottom)+1.5rem)] pt-6 text-sm text-ink-3 sm:flex-row sm:justify-between sm:px-6 md:pb-8 lg:px-8">
          <p>
            <span className="font-semibold text-ink-2">{BRAND.name}</span> · Made for {BRAND.city} and the cities like it
          </p>
          <p>
            <Link href="/list" className="link">
              List your business
            </Link>
          </p>
        </div>
      </footer>
    </main>
  );
}
