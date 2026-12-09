"use client";

import Link from "next/link";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, ApiError, type Business, type Deal, type Feed } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { MERCHANT_PRICE } from "@/lib/site";
import { useLang } from "@/components/Lang";
import { Icon } from "@/components/ui/Icon";
import { LiveStrip, liveLines } from "@/components/ui/LiveStrip";
import { CricketBall, CricketSet, Jalebi, Kulhad, Momos, Peg, STREET, StringLights, Thela, TicketArt } from "@/components/ui/Illustrations";

/* The landing page is the street corner itself: a thela fills up with tonight's city as you scroll,
   a live strip runs what's happening, deals hang on a line, and each part of the app gets its own
   full-colour chapter. Everything is flat, hand-drawn and data-backed; no stock gradients. */

type Stats = { live: number; businesses: number; deals: number; events: number; waitlist: number };

const HERO = {
  en: {
    // never a zero as the headline: live trucks if any, else how many places are listed, else just the name
    eyebrow: (s: Stats | null | undefined) =>
      s?.live
        ? `${BRAND.name} ${BRAND.city} · ${s.live} food truck${s.live > 1 ? "s" : ""} parked right now`
        : s?.businesses
          ? `${BRAND.name} ${BRAND.city} · ${s.businesses} place${s.businesses > 1 ? "s" : ""} to try`
          : `${BRAND.name} ${BRAND.city}`,
    title: "Your city, live.",
    pitch: "Food trucks parked tonight, shops opening this week, turfs to book and games to join. Everything happening at the corner, on your phone.",
    primary: "See what's on tonight",
    secondary: "List your business",
    near: "Near me",
    hint: "Scroll: tonight is dropping in",
  },
  hi: {
    eyebrow: (s: Stats | null | undefined) => (s?.live ? `नुक्कड़ बरेली · अभी ${s.live} फ़ूड ट्रक लगे हैं` : s?.businesses ? `नुक्कड़ बरेली · ${s.businesses} जगहें` : "नुक्कड़ बरेली"),
    title: "आपका शहर, लाइव।",
    pitch: "आज रात कहाँ फ़ूड ट्रक लगे हैं, इस हफ़्ते कौन-सी दुकानें खुल रही हैं, टर्फ़ बुकिंग और गेम्स। नुक्कड़ की हर बात, आपके फ़ोन पर।",
    primary: "आज रात क्या है, देखें",
    secondary: "अपना बिज़नेस जोड़ें",
    near: "पास में",
    hint: "स्क्रॉल करें",
  },
};

/* ───────── 1. Hero: the thela fills up as you scroll ───────── */

/* Where each thing lands, as % of the thela box (360×300; the counter top is at 58%). */
const DROPS: { key: string; el: ReactNode; left: number; width: number; bottom: number; spin: number; range: [number, number] }[] = [
  { key: "momos", el: <Momos className="h-auto w-full" />, left: 14, width: 30, bottom: 41, spin: -14, range: [0.04, 0.32] },
  { key: "jalebi", el: <Jalebi className="h-auto w-full" />, left: 43, width: 14, bottom: 41.5, spin: 120, range: [0.14, 0.42] },
  { key: "kulhad", el: <Kulhad className="h-auto w-full" />, left: 57, width: 12, bottom: 41.5, spin: 18, range: [0.24, 0.52] },
  { key: "ball", el: <CricketBall className="h-auto w-full" />, left: 70, width: 10, bottom: 41.5, spin: 260, range: [0.34, 0.62] },
  { key: "ticket", el: <TicketArt className="h-auto w-full" />, left: 62, width: 26, bottom: 64, spin: -30, range: [0.44, 0.74] },
];

function Drop({ p, d }: { p: MotionValue<number>; d: (typeof DROPS)[number] }) {
  const y = useTransform(p, [d.range[0], d.range[1]], ["-115svh", "0svh"]);
  const rotate = useTransform(p, [d.range[0], d.range[1]], [d.spin, d.key === "ticket" ? 8 : 0]);
  const opacity = useTransform(p, [d.range[0], d.range[0] + 0.04], [0, 1]);
  return (
    <motion.div style={{ y, rotate, opacity, left: `${d.left}%`, width: `${d.width}%`, bottom: `${d.bottom}%` }} className="absolute will-change-transform">
      {d.el}
    </motion.div>
  );
}

function StreetHero({ stats }: { stats: Stats | null | undefined }) {
  const { lang } = useLang();
  const c = HERO[lang];
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 140, damping: 26, mass: 0.4 });
  const hint = useTransform(p, [0, 0.08], [1, 0]);
  const settled = useTransform(p, [0, 1], [1, 1]);
  const done = reduce ? settled : p; // reduced motion: everything already in the thela

  return (
    <section ref={ref} aria-labelledby="hero-title" className={`relative ${reduce ? "" : "h-[230svh]"}`}>
      <div className={`${reduce ? "" : "sticky top-0"} flex min-h-[38rem] flex-col overflow-hidden ${reduce ? "" : "h-[100svh]"}`}>
        {/* copy + actions */}
        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 pt-[calc(3.5rem+env(safe-area-inset-top)+1.25rem)] sm:px-6 md:pt-24 lg:px-8">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-ink-2">
            {/* the pulsing dot means something is live right now, so it only shows when it's true */}
            {!!stats?.live && <span className="live-dot" />}
            {c.eyebrow(stats)}
          </p>
          <h1 id="hero-title" className="mt-2 max-w-xl font-display text-[clamp(2.25rem,6vw,4rem)] leading-[1] text-ink">
            <span className="sr-only">{BRAND.name} {BRAND.city}: </span>
            {c.title}
          </h1>
          <p className="mt-3 max-w-md text-ink-2 sm:text-lg">{c.pitch}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <Link href="/pulse" className="btn-primary btn-lg">
              {c.primary}
              <Icon name="arrowRight" size={18} />
            </Link>
            <Link href="/list" className="btn-secondary btn-lg">
              {c.secondary}
            </Link>
            <Link href="/near" className="btn-ghost btn-lg">
              <Icon name="pin" size={18} />
              {c.near}
            </Link>
          </div>
        </div>

        {/* the poster: a huge wordmark with the thela standing in front of it */}
        <div className="relative mx-auto mt-auto w-full max-w-6xl flex-1 px-4 sm:px-6 lg:px-8">
          <p aria-hidden className="pointer-events-none absolute inset-x-0 bottom-[calc(4.25rem+env(safe-area-inset-bottom)+12%)] select-none text-center font-display leading-[0.8] text-ink/[0.07] md:bottom-[10%]" style={{ fontSize: "clamp(6.5rem, 27vw, 25rem)" }}>
            nukkad
          </p>
          <div className="absolute bottom-[calc(4.25rem+env(safe-area-inset-bottom))] left-1/2 w-[min(84vw,38rem,52svh)] -translate-x-1/2 md:bottom-[3%] md:w-[min(84vw,38rem,58svh)]">
            <div className="relative">
              <Thela className="relative h-auto w-full" />
              {DROPS.map((d) => (
                <Drop key={d.key} p={done} d={d} />
              ))}
            </div>
          </div>
          {!reduce && (
            <motion.p style={{ opacity: hint }} className="absolute bottom-3 right-4 hidden items-center gap-1.5 text-sm text-ink-3 sm:flex">
              {c.hint}
              <Icon name="chevronDown" size={16} />
            </motion.p>
          )}
        </div>
      </div>
    </section>
  );
}

/* ───────── 3. Tonight's deals, pegged on a line ───────── */

const TICKET_BG = [STREET.haldi, STREET.paper, "#ffd2ad", "#cdebd9"];

function DealLine({ deals }: { deals: Deal[] | undefined }) {
  if (deals && deals.length === 0) return null;
  const list = deals?.slice(0, 7);
  return (
    <section aria-labelledby="deals-title" className="py-16 sm:py-24">
      <div className="mx-auto flex max-w-6xl items-end justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div>
          <p className="section-eyebrow">On the line tonight</p>
          <h2 id="deals-title" className="mt-1 font-display text-[clamp(2rem,5vw,3.5rem)] leading-none">
            Deals you show at the counter
          </h2>
        </div>
        <Link href="/pulse" className="link hidden shrink-0 sm:inline-flex">
          All deals →
        </Link>
      </div>

      <div className="no-scrollbar mt-10 overflow-x-auto pb-6">
        <ul className="deal-line relative mx-auto flex w-max snap-x snap-mandatory gap-5 px-4 pt-4 sm:px-6 lg:px-8">
          <span aria-hidden className="pointer-events-none absolute inset-x-0 top-[1.15rem] h-0.5 bg-ink" />
          {(list ?? Array.from({ length: 4 }, () => null)).map((d, i) => {
            const b = d && typeof d.business === "object" ? (d.business as Pick<Business, "slug" | "name" | "emoji" | "area">) : null;
            const tilt = [-2.5, 1.5, -1, 2.5, -2, 1, -1.5][i % 7];
            return (
              <li key={d?._id ?? i} className="relative w-[15.5rem] shrink-0 snap-center pt-5 transition-[filter,opacity] duration-200" style={{ rotate: `${tilt}deg` }}>
                <Peg className="absolute left-1/2 top-0 z-10 h-9 w-4 -translate-x-1/2" />
                {d ? (
                  <Link href={b ? `/b/${b.slug}` : "/pulse"} className="ticket block px-5 pb-4 pt-5 text-ink transition-transform duration-200 hover:-translate-y-1 focus-visible:-translate-y-1" style={{ background: TICKET_BG[i % TICKET_BG.length] }}>
                    <span className="flex items-center gap-2 text-sm font-semibold">
                      <span aria-hidden className="text-xl">{b?.emoji ?? "🎟️"}</span>
                      <span className="truncate">{b?.name}</span>
                    </span>
                    <span className="mt-2 block font-display text-2xl leading-[1.05]">{d.title}</span>
                    <span className="ticket-cut mt-4 flex items-center justify-between pt-3 text-xs font-semibold uppercase tracking-wider">
                      <span>{Math.max(0, d.limit - d.claimedCount)} left</span>
                      <span>Claim →</span>
                    </span>
                  </Link>
                ) : (
                  <span className="ticket skeleton block h-40" />
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/* ───────── 4. Chapters: Eat · Play · Go out ───────── */

function Chapter({ tone, word, hindi, children, art, cta, artFirst }: { tone: { bg: string; fg: string; sub: string }; word: string; hindi: string; children: ReactNode; art: ReactNode; cta: { href: string; label: string }; artFirst?: boolean }) {
  return (
    <section style={{ background: tone.bg, color: tone.fg }} aria-labelledby={`ch-${word}`}>
      <div className="mx-auto grid min-h-[78svh] max-w-6xl items-center gap-10 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24 lg:px-8">
        <div className={artFirst ? "md:order-2" : ""}>
          <p className="font-display text-2xl" style={{ color: tone.sub }}>
            {hindi}
          </p>
          <h2 id={`ch-${word}`} className="font-display leading-[0.85]" style={{ fontSize: "clamp(5rem, 16vw, 11rem)" }}>
            {word}
          </h2>
          <div className="mt-6 max-w-md space-y-4 text-lg leading-relaxed">{children}</div>
          <Link href={cta.href} className="btn btn-lg mt-8 border-2 hover:opacity-90" style={{ background: tone.fg, color: tone.bg, borderColor: tone.fg }}>
            {cta.label}
            <Icon name="arrowRight" size={18} />
          </Link>
        </div>
        <div className={`flex justify-center ${artFirst ? "md:order-1" : ""}`}>{art}</div>
      </div>
    </section>
  );
}

function Chapters({ stats }: { stats: Stats | null | undefined }) {
  const n = (v: number | undefined, one: string, many: string) => (v === undefined ? "" : `${v.toLocaleString("en-IN")} ${v === 1 ? one : many}`);
  return (
    <>
      <Chapter
        tone={{ bg: "#b3271f", fg: STREET.paper, sub: "#ffd2ad" }}
        word="Eat"
        hindi="खाओ"
        cta={{ href: "/pulse", label: "See tonight's food" }}
        art={
          <div className="relative w-full max-w-md">
            <Momos className="h-auto w-[78%]" />
            <Kulhad className="absolute -top-6 right-[6%] h-auto w-[22%] rotate-6" />
            <Jalebi className="absolute bottom-[-8%] right-[18%] h-auto w-[20%]" />
          </div>
        }
      >
        <p>Momos at the market gate, kulhad chai by Gandhi Udyan, a bakery opening on Saturday. Follow a truck and get a ping when it parks near you.</p>
        <p className="font-semibold">{stats?.live ? `${n(stats.live, "truck", "trucks")} parked right now.` : "Trucks go live every evening."}</p>
      </Chapter>
      <Chapter
        tone={{ bg: STREET.turf, fg: STREET.paper, sub: "#bfe8cf" }}
        word="Play"
        hindi="खेलो"
        artFirst
        cta={{ href: "/play", label: "Book a turf" }}
        art={<CricketSet className="h-auto w-full max-w-sm" />}
      >
        <p>Box cricket at nine, pickleball at seven. See every free slot for the week, split the cost with friends and pay at the venue.</p>
        <p className="font-semibold">Short of players? Post an open game and people nearby join in.</p>
      </Chapter>
      <Chapter
        tone={{ bg: STREET.night, fg: STREET.paper, sub: STREET.haldi }}
        word="Go out"
        hindi="घूमो"
        cta={{ href: "/bareilly/events", label: "See this week" }}
        art={<StringLights className="h-auto w-full max-w-lg" />}
      >
        <p>Run clubs, night rides, food fests, acoustic evenings and local tournaments. Say &ldquo;I&apos;m in&rdquo; with one tap and follow live scores.</p>
        <p className="font-semibold">{stats?.events ? `${n(stats.events, "event", "events")} coming up.` : "New events every week."}</p>
      </Chapter>
    </>
  );
}

/* ───────── 5. For shops: painted like a shop sign ───────── */

const steps = [
  { when: "D-14", text: "Free page, photos and a countdown with Notify me" },
  { when: "D-7", text: "Teasers with local creators, alerts to people nearby" },
  { when: "D-3", text: "Reminders and early-bird coupons for everyone waiting" },
  { when: "D-day", text: "First-100 coupons and a pin on the city map" },
  { when: "D+7", text: "Verified reviews and a second-visit coupon" },
  { when: "D+30", text: "Footfall and coupons used, deal by deal" },
];

function ForShops() {
  return (
    <section id="business" aria-labelledby="business-title" style={{ background: STREET.haldi }} className="text-ink">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[1.1fr_1fr] md:py-24 lg:px-8">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest">For shops, cafés and food trucks</p>
          <h2 id="business-title" className="mt-3 font-display leading-[0.95]" style={{ fontSize: "clamp(2.75rem, 7vw, 5rem)" }}>
            Opening a shop? We run the launch.
          </h2>
          <p className="mt-5 max-w-md text-lg">See who actually walks in: customers show a Nukkad coupon at your counter, you enter the code, it counts.</p>
          <p className="mt-6 inline-flex items-baseline gap-2 border-2 border-ink px-4 py-2" style={{ background: STREET.paper }}>
            <span className="font-display text-4xl">{MERCHANT_PRICE.headline}</span>
            <span className="font-semibold">{MERCHANT_PRICE.detail}</span>
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/list" className="btn-primary btn-lg">
              List your business free
              <Icon name="arrowRight" size={18} />
            </Link>
          </div>
        </div>
        <ol className="self-center border-2 border-ink" style={{ background: STREET.paper }}>
          {steps.map((s, i) => (
            <li key={s.when} className={`grid grid-cols-[5.5rem_1fr] items-baseline gap-3 px-4 py-3.5 sm:px-5 ${i ? "border-t-2 border-dashed border-ink/25" : ""}`}>
              <span className="font-display text-2xl text-chili-deep">{s.when}</span>
              <span className="font-medium">{s.text}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ───────── 6. Waitlist ───────── */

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
        <h2 id="waitlist-title" className="font-display text-4xl leading-none">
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
              <p className="mt-0.5 text-ink-2">We&apos;ll message you on WhatsApp about launch-week deals near you.</p>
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
            <p className="text-center text-xs text-ink-3">
              We&apos;ll only use your number to message you about {BRAND.name}. By joining you agree to the{" "}
              <Link href="/terms" className="underline underline-offset-2 hover:text-ink">Terms</Link> and{" "}
              <Link href="/privacy" className="underline underline-offset-2 hover:text-ink">Privacy Policy</Link>.
            </p>
          </form>
        )}
      </div>
    </section>
  );
}

export default function Landing() {
  // undefined = loading, null = couldn't load
  const [stats, setStats] = useState<Stats | null | undefined>(undefined);
  const [feed, setFeed] = useState<Feed | null | undefined>(undefined);

  useEffect(() => {
    api<Stats>("/api/stats", { auth: false })
      .then(setStats)
      .catch(() => setStats(null));
    api<Feed>("/api/feed?when=week", { auth: false })
      .then(setFeed)
      .catch(() => setFeed(null));
  }, []);

  return (
    <main>
      <StreetHero stats={stats} />
      <LiveStrip lines={feed ? liveLines(feed) : undefined} />
      <DealLine deals={feed === null ? [] : feed?.deals} />
      <Chapters stats={stats} />
      <ForShops />
      <Waitlist />
    </main>
  );
}
