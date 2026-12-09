"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api, type Feed } from "@/lib/api";
import { DealCard, EventCard, NewCard, OpeningCard, TruckCard } from "./Cards";
import { useCity } from "../City";
import { useLang } from "../Lang";
import { Icon, type IconName } from "../ui/Icon";
import { EmptyState, ErrorState, PageHeader, Segmented, SectionHeader } from "../ui/Primitives";
import { LiveStrip, liveLines } from "../ui/LiveStrip";

const tabs = [
  { id: "today", label: "today" },
  { id: "tonight", label: "tonight" },
  { id: "weekend", label: "weekend" },
  { id: "week", label: "week" },
] as const;
type When = (typeof tabs)[number]["id"];

/** Section labels come from the shared dictionary with an emoji in front; headings use line icons instead. */
const plain = (s: string) => s.replace(/^[^\p{L}\p{N}]+/u, "");

function Section({ id, icon, title, count, sub, className = "", children }: { id: string; icon: IconName; title: string; count: number; sub?: string; className?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className={`min-w-0 ${className}`}>
      <SectionHeader
        id={id}
        title={
          <span className="flex items-center gap-2">
            <Icon name={icon} size={18} className="text-ink-3" />
            {title}
            <span className="text-sm font-medium tabular-nums text-ink-3">{count}</span>
          </span>
        }
        description={sub}
      />
      {children}
    </section>
  );
}

/** Horizontal scroller on phones (bleeds to the screen edges), a grid from tablet width up. */
const tiles = "no-scrollbar -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:scroll-px-6 sm:px-6 md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 md:pb-0 xl:grid-cols-3";
const list = "divide-y divide-line border-y border-line";

function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div>
      <div className="skeleton mb-4 h-5 w-40" />
      <div className={list}>
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <div className="skeleton size-11 shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-3/5" />
              <div className="skeleton h-3 w-2/5" />
            </div>
            <div className="skeleton h-10 w-20 shrink-0" />
          </div>
        ))}
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <div aria-busy="true" aria-label="Loading" className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-10">
        <div>
          <div className="skeleton mb-4 h-5 w-48" />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className={`h-[74px] rounded-lg border border-line bg-surface p-3 ${i > 0 ? "hidden md:block" : ""}`}>
                <div className="flex gap-3">
                  <div className="skeleton size-12 shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="skeleton h-4 w-3/4" />
                    <div className="skeleton h-3 w-1/2" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <RowsSkeleton />
      </div>
      <RowsSkeleton rows={4} />
    </div>
  );
}

export default function Pulse() {
  const [when, setWhen] = useState<When>("today");
  const { city } = useCity();
  const { t, lang } = useLang();
  const [data, setData] = useState<{ key: string; feed: Feed } | null>(null);
  const [err, setErr] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const key = `${city.slug}:${when}`;
  const feed = data?.key === key ? data.feed : null;

  useEffect(() => {
    let alive = true;
    api<Feed>(`/api/feed?when=${when}&city=${city.slug}`)
      .then((f) => {
        if (!alive) return;
        setErr(false);
        setData({ key: `${city.slug}:${when}`, feed: f });
      })
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
    };
  }, [when, city.slug, attempt]);

  const label = t(tabs.find((x) => x.id === when)!.label);
  const title = `${t("whatsOn")} ${lang === "en" ? label.toLowerCase() : label}`;

  const counts = feed && { trucks: feed.liveTrucks.length, events: feed.events.length, deals: feed.deals.length, soon: feed.comingSoon.length, fresh: feed.newOpenings.length };
  const empty = counts && Object.values(counts).every((n) => n === 0);
  const hasMain = !!counts && counts.trucks + counts.events + counts.fresh > 0;
  const hasSide = !!counts && counts.deals + counts.soon > 0;
  const twoCol = hasMain && hasSide;

  return (
    <main className="page">
      <PageHeader
        eyebrow={
          <span className="flex items-center gap-2">
            <span className="live-dot" /> {city.name} pulse
          </span>
        }
        title={title}
        actions={
          <>
            <Link href="/near" className="btn-secondary btn-sm">
              <Icon name="pin" size={15} />
              {t("near")}
            </Link>
            <Segmented label="When" options={tabs.map((x) => ({ value: x.id, label: t(x.label) }))} value={when} onChange={setWhen} />
          </>
        }
      />
      {feed && liveLines(feed).length > 0 && (
        <div className="relative left-1/2 mt-6 w-screen -translate-x-1/2">
          <LiveStrip lines={liveLines(feed)} />
        </div>
      )}

      {err && !feed ? (
        <div className="mt-8">
          <ErrorState
            message="Couldn't load what's on. Check your connection."
            onRetry={() => {
              setErr(false);
              setAttempt((n) => n + 1);
            }}
          />
        </div>
      ) : !feed || !counts ? (
        <Skeleton />
      ) : empty ? (
        city.status === "coming_soon" ? (
          <EmptyState
            className="mt-8"
            icon="store"
            title={`${city.name} is coming soon`}
            body="We're signing up food trucks, cafés and venues here. Join the list to know when we launch."
            action={<Link href="/#business" className="btn-primary">Join the list</Link>}
          />
        ) : (
          <EmptyState
            className="mt-8"
            icon="pulse"
            title={`Quiet ${lang === "en" ? label.toLowerCase() : label} so far`}
            body="Nothing live, no deals or events yet. Check back later or look at the whole week."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {when !== "week" && <button type="button" onClick={() => setWhen("week")} className="btn-secondary">See this week</button>}
                <Link href="/near" className="btn-primary">
                  <Icon name="pin" size={16} />
                  {t("nearCta")}
                </Link>
              </div>
            }
          />
        )
      ) : (
        /* Phones: one column ordered trucks → deals → events → opening soon → new.
           Desktop: main feed on the left, deals and openings in a side column. */
        <div className={`mt-8 grid grid-cols-1 gap-10 ${twoCol ? "lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-x-10 xl:grid-cols-[minmax(0,1fr)_24rem]" : ""}`}>
          <div className="contents lg:block lg:space-y-10">
            {counts.trucks > 0 && (
              <Section id="sec-live" icon="truck" title={plain(t("liveNow"))} count={counts.trucks} sub={t("liveSub")} className="order-1">
                <div className={tiles}>
                  {feed.liveTrucks.map((b) => (
                    <TruckCard key={b._id} b={b} />
                  ))}
                </div>
              </Section>
            )}
            {counts.events > 0 && (
              <Section id="sec-events" icon="calendar" title={plain(t("happening"))} count={counts.events} sub={t("happeningSub")} className="order-3">
                <ul className={list}>
                  {feed.events.map((e) => (
                    <EventCard key={e._id} e={e} />
                  ))}
                </ul>
              </Section>
            )}
            {counts.fresh > 0 && (
              <Section id="sec-new" icon="sparkle" title={plain(t("justOpened"))} count={counts.fresh} sub={t("justOpenedSub")} className="order-5">
                <div className={tiles}>
                  {feed.newOpenings.map((b) => (
                    <NewCard key={b._id} b={b} />
                  ))}
                </div>
              </Section>
            )}
          </div>
          <div className="contents lg:block lg:space-y-10">
            {counts.deals > 0 && (
              <Section id="sec-deals" icon="ticket" title={plain(t("hotDeals"))} count={counts.deals} sub={t("dealsSub")} className="order-2">
                <ul className={list}>
                  {feed.deals.map((d) => (
                    <DealCard key={d._id} d={d} />
                  ))}
                </ul>
              </Section>
            )}
            {counts.soon > 0 && (
              <Section id="sec-soon" icon="clock" title={plain(t("openingSoon"))} count={counts.soon} sub={t("openingSub")} className="order-4">
                <ul className={list}>
                  {feed.comingSoon.map((b) => (
                    <OpeningCard key={b._id} b={b} />
                  ))}
                </ul>
              </Section>
            )}
          </div>
        </div>
      )}
    </main>
  );
}
