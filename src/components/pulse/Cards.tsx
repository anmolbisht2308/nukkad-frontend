"use client";

import Link from "next/link";
import { useState } from "react";
import { api, type Business, type Deal, type Event } from "@/lib/api";
import { compact, dayIST, kindLabel, timeIST, untilIST } from "@/lib/format";
import { useAuth } from "../Auth";
import { useCoupon } from "../ui/Coupon";
import { WhatsAppShare } from "../ui/Share";
import { Countdown } from "../ui/Countdown";
import { Icon } from "../ui/Icon";
import { BizAvatar } from "../ui/Primitives";
import { toast } from "@/components/ui/Toast";

/* Feed items for City Pulse: flat, scannable rows and compact tiles. No scroll reveals. */

/** Kept for older imports: cards used to reveal on scroll, now they render straight away. */
export const cardIn = (i: number) => ({ initial: false as const, custom: i });

const IST = "Asia/Kolkata";

/** "ends today 9:30 pm", "ends tomorrow 11:00 am", "ends Fri, 11 Dec" */
export const endsLabel = (d: string) => {
  const day = dayIST(d);
  return day === "Today" || day === "Tomorrow" ? `ends ${day.toLowerCase()} ${timeIST(d)}` : `ends ${day}`;
};

/** Small calendar block: day on top, time below. */
export function DateBlock({ at }: { at: string }) {
  const day = dayIST(at);
  const top = day === "Today" ? "Today" : day === "Tomorrow" ? "Tmrw" : new Date(at).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", timeZone: IST });
  return (
    <span className="flex w-16 shrink-0 flex-col items-center justify-center rounded-md border border-line bg-surface py-1.5 text-center leading-tight">
      <span className="text-xs font-semibold text-accent-ink">{top}</span>
      <span className="mt-0.5 text-sm font-semibold tabular-nums text-ink">{timeIST(at)}</span>
    </span>
  );
}

/** A food truck parked right now: compact tile (sits in a horizontal scroller on phones, a grid on wider screens). */
export function TruckCard({ b }: { b: Business; i?: number }) {
  return (
    <Link
      href={`/b/${b.slug}`}
      className="flex w-[17rem] shrink-0 snap-start items-center gap-3 rounded-lg border border-line bg-surface p-3 transition-colors hover:border-line-strong md:w-auto"
    >
      <BizAvatar b={b} size={48} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block font-semibold leading-snug text-ink">{b.name}</span>
        <span className="mt-0.5 flex items-center gap-1 text-sm text-ink-2">
          <Icon name="pin" size={14} className="text-ink-3" />
          <span className="truncate">{b.live?.spot ?? b.area}</span>
        </span>
        <span className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-success">
          <span className="live-dot" /> Live {b.live?.until ? untilIST(b.live.until) : "now"}
        </span>
      </span>
    </Link>
  );
}

/** Opening soon: countdown + "Notify me", as a list row. */
export function OpeningCard({ b }: { b: Business; i?: number }) {
  const { withLogin } = useAuth();
  const [done, setDone] = useState(false);
  const [count, setCount] = useState(b.opening.notifyCount);
  const notify = () =>
    withLogin(async () => {
      try {
        const r = await api<{ added: boolean }>(`/api/businesses/${b.slug}/notify`, { method: "POST" });
        setDone(true);
        if (r.added) setCount((c) => c + 1);
        toast.success(`We'll ping you when ${b.name} opens`, { emoji: "🔔" });
      } catch (x) {
        toast.error(x);
      }
    }, "notify");
  return (
    <li className="flex items-center gap-3 py-3">
      <Link href={`/b/${b.slug}`} tabIndex={-1} aria-hidden>
        <BizAvatar b={b} size={44} />
      </Link>
      <div className="min-w-0 flex-1">
        <Link href={`/b/${b.slug}`} className="block font-semibold leading-snug text-ink hover:underline">{b.name}</Link>
        {b.opening.date ? (
          <p className="text-sm text-ink-2">
            Opens in <span className="tabular-nums text-ink"><Countdown to={b.opening.date} compact /></span>
          </p>
        ) : (
          <p className="text-sm text-ink-2">Opening soon · {b.area}</p>
        )}
        <p className="text-xs text-ink-3 tabular-nums">{compact(count)} waiting</p>
      </div>
      <button type="button" onClick={notify} aria-pressed={done} className={done ? "btn-secondary shrink-0 px-3 text-success" : "btn-secondary shrink-0 px-3"}>
        <Icon name={done ? "check" : "bell"} size={16} />
        {done ? "On the list" : "Notify me"}
      </button>
    </li>
  );
}

/** Just opened: compact tile with a "New" tag. */
export function NewCard({ b }: { b: Business; i?: number }) {
  return (
    <Link
      href={`/b/${b.slug}`}
      className="flex w-[15rem] shrink-0 snap-start items-center gap-3 rounded-lg border border-line bg-surface p-3 transition-colors hover:border-line-strong md:w-auto"
    >
      <BizAvatar b={b} size={48} />
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block font-semibold leading-snug text-ink">{b.name}</span>
        <span className="block truncate text-sm text-ink-2">{kindLabel[b.kind]} · {b.area}</span>
        <span className="badge-accent mt-1">New</span>
      </span>
    </Link>
  );
}

/** A deal as a list row with an obvious Claim button. */
export function DealCard({ d }: { d: Deal; i?: number }) {
  const { claim } = useCoupon();
  const b = typeof d.business === "object" ? d.business : null;
  if (!b) return null;
  const left = Math.max(0, d.limit - d.claimedCount);
  const low = d.limit > 0 && left / d.limit <= 0.15;
  return (
    <li className="flex items-center gap-3 py-3">
      <Link href={`/b/${b.slug}`} tabIndex={-1} aria-hidden>
        <BizAvatar b={b} size={44} />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="font-semibold leading-snug text-ink">{d.title}</p>
        <p className="truncate text-sm text-ink-2">
          <Link href={`/b/${b.slug}`} className="hover:underline">{b.name}</Link> · {b.area}
        </p>
        <p className={`text-xs tabular-nums ${low ? "font-medium text-warning" : "text-ink-3"}`}>
          {left} left · {endsLabel(d.endsAt)}
        </p>
      </div>
      <WhatsAppShare what="deal" path={`/b/${b.slug}`} label={`Share ${d.title} on WhatsApp`} text={`${d.title} at ${b.name}, ${b.area}. Claim it free on Nukkad:`} />
      <button type="button" onClick={() => claim(d._id, d.title, b, d.endsAt)} className="btn-primary shrink-0 px-4">
        Claim
      </button>
    </li>
  );
}

/** An event as a list row: date block, title, venue, price, going count and an "I'm in" toggle. */
export function EventCard({ e }: { e: Event; i?: number }) {
  const { withLogin } = useAuth();
  const [going, setGoing] = useState(false);
  const [count, setCount] = useState(e.rsvpCount);
  const rsvp = () =>
    withLogin(async () => {
      try {
        const r = await api<{ going: boolean }>(`/api/events/${e.slug}/rsvp`, { method: "POST" });
        setGoing(r.going);
        setCount((c) => c + (r.going ? 1 : -1));
        if (r.going) toast.success("You're in!", { emoji: e.emoji, description: `${e.title} · ${dayIST(e.startsAt)}, ${timeIST(e.startsAt)}` });
        else toast.info("RSVP removed", { description: e.title });
      } catch (x) {
        toast.error(x);
      }
    }, "rsvp");
  return (
    <li className="flex items-center gap-3 py-3">
      <DateBlock at={e.startsAt} />
      <div className="min-w-0 flex-1">
        <Link href={`/events/${e.slug}`} className="block font-semibold leading-snug text-ink hover:underline">
          <span aria-hidden className="mr-1">{e.emoji}</span>
          {e.title}
        </Link>
        <p className="truncate text-sm text-ink-2">
          {[e.venue, kindLabel[e.kind] ?? e.kind].filter(Boolean).join(" · ")}
        </p>
        <p className="text-xs tabular-nums text-ink-3">
          <span className={e.price ? "" : "font-medium text-success"}>{e.price ? `₹${e.price}` : "Free"}</span> · {count} going
        </p>
      </div>
      <button type="button" onClick={rsvp} aria-pressed={going} className={going ? "btn-secondary shrink-0 px-3 text-success" : "btn-secondary shrink-0 px-3"}>
        {going && <Icon name="check" size={16} />}
        {going ? "Going" : "I'm in"}
      </button>
    </li>
  );
}

export { timeIST };
