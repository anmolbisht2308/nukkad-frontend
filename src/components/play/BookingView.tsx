"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError, type User } from "@/lib/api";
import { mapsLink } from "@/lib/format";
import { pay, PAYMENTS_LIVE, rupees } from "@/lib/pay";
import {
  dateChip,
  hourLabel,
  longDate,
  nextDays,
  rangeLabel,
  SPORT_META,
  whatsappShare,
  type Availability,
  type BookingResponse,
  type Court,
  type Slot,
  type Venue,
} from "@/lib/play";
import { useAuth } from "../Auth";
import { ModalEffects } from "@/components/ui/overlay";
import { ShareButtons } from "@/components/ui/Share";
import { track } from "@/lib/track";
import { Icon, WhatsAppIcon } from "@/components/ui/Icon";
import { BizAvatar, ErrorState, Meta } from "@/components/ui/Primitives";

type Phase = "idle" | "creating" | "paying" | "done";
/** One booking is at most 2 court-hours (the API allows 2 per venue per day). */
const MAX_HOURS = 2;
/** Stable ref callback: moves focus into the confirmation once, when it opens. */
const focusOnMount = (el: HTMLElement | null) => el?.focus({ preventScroll: true });

function SlotButton({ s, picked, onTap }: { s: Slot; picked: boolean; onTap: () => void }) {
  const free = s.status === "free";
  const tone = picked
    ? "border-ink bg-ink text-white"
    : free
      ? "border-line-strong bg-surface text-ink hover:border-ink"
      : "border-transparent bg-subtle text-ink-3";
  return (
    <button
      type="button"
      disabled={!free}
      aria-pressed={free ? picked : undefined}
      onClick={onTap}
      className={`relative flex min-h-[3.75rem] flex-col justify-center rounded-md border px-3 py-2 text-left transition-colors duration-150 ${tone}`}
    >
      <span className={`block font-semibold tabular-nums ${free ? "" : "line-through decoration-ink-3/50"}`}>{hourLabel(s.hour)}</span>
      <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm tabular-nums">
        {s.status === "booked" ? "Booked" : s.status === "past" ? "Past" : rupees(s.price)}
        {s.peak && free && (
          <span className={`text-[11px] font-semibold uppercase tracking-wide ${picked ? "text-white/80" : "text-accent-ink"}`}>Peak</span>
        )}
      </span>
      {picked && <Icon name="check" size={14} strokeWidth={2.5} className="absolute right-2 top-2" />}
    </button>
  );
}

export default function BookingView({ venue, courts }: { venue: Venue; courts: Court[] }) {
  const { user, withLogin, updateUser } = useAuth();
  // Google accounts have no phone; the venue needs a number to reach the player, so ask once
  const [contact, setContact] = useState("");
  const userRef = useRef(user);
  useEffect(() => {
    userRef.current = user;
  });
  const needsContact = !!user && !user.phone && !user.contactPhone;
  const days = useMemo(() => nextDays(7), []);
  const [date, setDate] = useState(days[0]);
  const [courtId, setCourtId] = useState(courts[0]?._id ?? "");
  const [sel, setSel] = useState<{ key: string; start: number; hours: number } | null>(null);
  const [avail, setAvail] = useState<Availability | null>(null);
  const [availErr, setAvailErr] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  // pay at the venue is the default; online is offered only once real payments are switched on
  const [payMode, setPayMode] = useState<"online" | "venue">("venue");
  const [friends, setFriends] = useState<{ name: string; phone: string }[]>([]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState<{ amount: number; share: number; label: string; mode: "online" | "venue" } | null>(null);

  useEffect(() => {
    let alive = true;
    api<Availability>(`/api/play/venues/${venue.slug}/availability?date=${date}`, { auth: false })
      .then((a) => {
        if (!alive) return;
        setAvail(a);
        setAvailErr(null);
      })
      .catch(() => alive && setAvailErr(date));
    return () => {
      alive = false;
    };
  }, [venue.slug, date, refresh]);

  const key = `${date}:${courtId}`;
  const selection = sel?.key === key ? sel : null; // selection resets when date/court changes
  const view = avail?.date === date ? avail : null;
  const loadFailed = !view && availErr === date;
  const court = courts.find((c) => c._id === courtId);
  const slots = view?.courts.find((c) => c._id === courtId)?.slots ?? [];

  const freeRun = (start: number) => {
    let n = 0;
    while (n < MAX_HOURS && slots.find((s) => s.hour === start + n)?.status === "free") n++;
    return n;
  };
  const maxHours = selection ? freeRun(selection.start) : 0;
  const amount = selection ? slots.filter((s) => s.hour >= selection.start && s.hour < selection.start + selection.hours).reduce((a, s) => a + s.price, 0) : 0;
  const people = 1 + friends.filter((f) => f.name.trim()).length;
  const share = Math.ceil(amount / people);
  const busy = phase === "creating" || phase === "paying";

  const tap = (hour: number) => {
    setErr(null);
    if (selection && hour >= selection.start && hour < selection.start + selection.hours) {
      setSel(null);
      return;
    }
    // tapping the slot right after the selection extends it
    if (selection && hour === selection.start + selection.hours && selection.hours < freeRun(selection.start)) {
      setSel({ ...selection, hours: selection.hours + 1 });
      return;
    }
    if (!selection && court) track("book_start", { slug: venue.slug, sport: court.sport });
    setSel({ key, start: hour, hours: 1 });
  };

  const book = () =>
    withLogin(async () => {
      if (!selection || !court) return;
      setErr(null);
      const u = userRef.current;
      if (u && !u.phone && !u.contactPhone) {
        const digits = contact.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
        if (!/^[6-9]\d{9}$/.test(digits)) return setErr("Add a 10-digit mobile number the venue can call about this booking.");
        try {
          const r = await api<{ user: Partial<User> }>("/api/auth/me", { method: "PATCH", body: { contactPhone: digits } });
          updateUser({ ...u, ...r.user, contactPhone: r.user.contactPhone ?? digits });
        } catch (e) {
          return setErr((e as ApiError).message);
        }
      }
      setPhase("creating");
      try {
        const split = friends.filter((f) => f.name.trim()).map((f) => ({ name: f.name.trim(), phone: f.phone.trim() || undefined }));
        const r = await api<BookingResponse>("/api/play/bookings", {
          body: { courtId, date, startHour: selection.start, hours: selection.hours, payMode, split },
        });
        if (r.order) {
          setPhase("paying");
          const proof = await pay(r.order, { name: venue.name, description: `${court.name} · ${longDate(date)} ${rangeLabel(selection.start, selection.hours)}` });
          await api(`/api/play/bookings/${r.booking._id}/confirm`, { body: { proof } });
        }
        setDone({
          amount: r.booking.amount,
          share: r.booking.participants[0]?.share ?? r.booking.amount,
          label: `${court.name} · ${longDate(date)}, ${rangeLabel(selection.start, selection.hours)}`,
          mode: payMode,
        });
        setPhase("done");
        setSel(null);
        setFriends([]);
        setRefresh((x) => x + 1);
      } catch (e) {
        setErr((e as ApiError).message);
        setPhase("idle");
        setRefresh((x) => x + 1);
      }
    }, "book");

  const actionLabel = phase === "creating" ? "Holding your slot…" : phase === "paying" ? "Processing payment…" : payMode === "online" ? `Pay ${rupees(amount)}` : "Reserve slot";
  const hasSelection = !!selection && !!court && phase !== "done";

  return (
    <main className={`page ${hasSelection ? "pb-44 md:pb-16" : ""}`}>
      <Link href="/play" className="-ml-1 inline-flex min-h-10 items-center gap-1 rounded-md px-1 text-sm font-medium text-ink-2 hover:text-ink">
        <Icon name="chevronLeft" size={16} />
        All venues
      </Link>

      {/* venue header */}
      <header className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-4">
          <BizAvatar b={venue} size={56} />
          <div className="min-w-0">
            <h1 className="page-title">{venue.name}</h1>
            {venue.tagline && <p className="mt-1 text-ink-2">{venue.tagline}</p>}
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <Meta icon="pin">{venue.area}</Meta>
              {venue.hours && <Meta icon="clock">{venue.hours}</Meta>}
              {venue.rating.count > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-sm text-ink-2">
                  <Icon name="star" size={15} fill="currentColor" className="text-accent" />
                  <span className="tabular-nums">{venue.rating.avg.toFixed(1)}</span>
                  <span className="text-ink-3">({venue.rating.count})</span>
                </span>
              ) : (
                <Meta icon="star">New venue</Meta>
              )}
            </div>
          </div>
        </div>
        <a href={mapsLink(venue.location.coordinates)} target="_blank" rel="noreferrer" onClick={() => track("directions_tap", { slug: venue.slug })} className="btn-secondary w-full shrink-0 sm:w-auto">
          <Icon name="navigation" size={16} />
          Directions
        </a>
      </header>

      <div className="mt-8 md:grid md:grid-cols-[minmax(0,1fr)_19rem] md:items-start md:gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* picker */}
        <div className="min-w-0 space-y-6">
          <section aria-labelledby="day-h">
            <h2 id="day-h" className="section-title mb-3">Pick a day</h2>
            <div role="group" aria-labelledby="day-h" className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {days.map((d) => {
                const c = dateChip(d);
                const on = d === date;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    aria-label={longDate(d)}
                    onClick={() => setDate(d)}
                    className={`flex min-h-14 flex-col items-center justify-center rounded-md border px-0.5 py-1.5 transition-colors duration-150 ${
                      on ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink hover:border-line-strong"
                    }`}
                  >
                    <span className={`text-xs font-medium ${on ? "text-white/80" : "text-ink-3"}`}>{c.top}</span>
                    <span className="text-lg font-semibold leading-tight tabular-nums">{c.bottom}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="slot-h">
            <h2 id="slot-h" className="section-title mb-3">{courts.length > 1 ? "Pick a court and time" : "Pick a time"}</h2>
            {courts.length > 1 && (
              <div role="group" aria-label="Court" className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                {courts.map((c) => (
                  <button key={c._id} type="button" aria-pressed={courtId === c._id} onClick={() => setCourtId(c._id)} className="chip min-h-10 shrink-0 px-3.5">
                    {c.name}
                  </button>
                ))}
              </div>
            )}
            {court && (
              <p className="text-sm text-ink-2">
                {SPORT_META[court.sport].label} · <span className="tabular-nums">{rupees(court.pricePerHour)}</span>/hr ·{" "}
                <span className="font-medium text-accent-ink">Peak</span> <span className="tabular-nums">{rupees(court.peakPricePerHour)}</span>/hr, {hourLabel(court.peakFrom)}–{hourLabel(court.peakTo)}
              </p>
            )}
            <p className="hint mt-1">Tap a slot to pick it. Tap the next slot to add an hour (up to {MAX_HOURS}).</p>

            <div className="mt-4">
              {loadFailed ? (
                <ErrorState message="Couldn't load free slots." onRetry={() => setRefresh((x) => x + 1)} />
              ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" aria-busy={!view}>
                  {!view && Array.from({ length: 12 }, (_, i) => <div key={i} className="skeleton h-[3.75rem]" />)}
                  {view &&
                    slots.map((s) => (
                      <SlotButton key={s.hour} s={s} picked={!!selection && s.hour >= selection.start && s.hour < selection.start + selection.hours} onTap={() => tap(s.hour)} />
                    ))}
                </div>
              )}
              {view && slots.length > 0 && slots.every((s) => s.status !== "free") && (
                <p className="mt-4 rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">Fully booked on {longDate(date)}. Try another day or court.</p>
              )}
              {view && (
                <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-3" aria-label="Slot key">
                  <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm border border-line-strong bg-surface" />Available</li>
                  <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-ink" />Selected</li>
                  <li className="flex items-center gap-1.5"><span className="font-semibold uppercase tracking-wide text-accent-ink">Peak</span>Higher rate</li>
                  <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm bg-subtle" />Booked or past</li>
                </ul>
              )}
            </div>
          </section>
        </div>

        {/* summary: inline below the grid on phones (with a fixed action bar), sticky side panel on wider screens */}
        <aside aria-labelledby="summary-h" className={`panel mt-8 md:sticky md:top-20 md:mt-0 md:flex md:max-h-[max(26rem,calc(100svh-17rem))] md:flex-col ${hasSelection ? "" : "hidden md:flex"}`}>
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
            <h2 id="summary-h" className="section-title">Your booking</h2>
            {hasSelection && (
              <button type="button" onClick={() => setSel(null)} aria-label="Clear selection" className="btn-icon -mr-2">
                <Icon name="x" size={18} />
              </button>
            )}
          </div>

          {!hasSelection || !selection || !court ? (
            <div className="px-4 py-6 text-center sm:px-5">
              <span className="mx-auto grid size-10 place-items-center rounded-md bg-subtle text-ink-3"><Icon name="clock" size={20} /></span>
              <p className="mt-3 text-sm text-ink-2">Pick a free slot to see the total.</p>
            </div>
          ) : (
            <>
              <div className="space-y-5 px-4 py-4 sm:px-5 md:min-h-0 md:flex-1 md:overflow-y-auto md:overscroll-contain">
                <dl className="space-y-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-ink-3">When</dt>
                    <dd className="text-right font-semibold text-ink">
                      {longDate(date)}
                      <br />
                      <span className="tabular-nums">{rangeLabel(selection.start, selection.hours)}</span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-3">Court</dt>
                    <dd className="text-right text-ink">{court.name}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-ink-3">Duration</dt>
                    <dd className="flex items-center rounded-md border border-line-strong">
                      <button type="button" disabled={selection.hours <= 1} onClick={() => setSel({ ...selection, hours: Math.max(1, selection.hours - 1) })} className="grid size-10 place-items-center rounded-l-md text-ink-2 hover:bg-subtle disabled:opacity-40" aria-label="Fewer hours">
                        <Icon name="minus" size={16} />
                      </button>
                      <span className="w-14 text-center font-semibold tabular-nums" aria-live="polite">{selection.hours} hr</span>
                      <button type="button" disabled={selection.hours >= maxHours} onClick={() => setSel({ ...selection, hours: selection.hours + 1 })} className="grid size-10 place-items-center rounded-r-md text-ink-2 hover:bg-subtle disabled:opacity-40" aria-label="More hours">
                        <Icon name="plus" size={16} />
                      </button>
                    </dd>
                  </div>
                </dl>

                {/* split */}
                <div role="group" aria-labelledby="split-h" className="border-t border-line pt-4">
                  <div className="flex items-center justify-between gap-2">
                    <p id="split-h" className="text-sm font-medium text-ink">Split with friends</p>
                    <button type="button" onClick={() => setFriends((f) => [...f, { name: "", phone: "" }])} className="btn-ghost btn-sm min-h-10">
                      <Icon name="plus" size={16} />
                      Add friend
                    </button>
                  </div>
                  {friends.length === 0 && <p className="hint">Add friends to split the cost. We&apos;ll track who has paid you back.</p>}
                  <div className="space-y-2">
                    {friends.map((f, i) => (
                      <div key={i} className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2">
                        <input value={f.name} aria-label={`Friend ${i + 1} name`} onChange={(e) => setFriends((all) => all.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} placeholder="Name" className="input min-h-10 text-sm" />
                        <input value={f.phone} aria-label={`Friend ${i + 1} phone (optional)`} type="tel" inputMode="numeric" onChange={(e) => setFriends((all) => all.map((x, k) => (k === i ? { ...x, phone: e.target.value } : x)))} placeholder="Phone" className="input min-h-10 text-sm" />
                        <button type="button" onClick={() => setFriends((all) => all.filter((_, k) => k !== i))} className="btn-icon size-10" aria-label={`Remove friend ${i + 1}`}>
                          <Icon name="x" size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                  {people > 1 && (
                    <p className="mt-3 rounded-md bg-subtle px-3 py-2 text-sm text-ink-2">
                      <span className="font-semibold tabular-nums text-ink">{rupees(share)} each</span> for {people} people. You pay the venue; {people > 2 ? `${people - 1} friends pay` : "your friend pays"} you back.
                    </p>
                  )}
                </div>

                {/* payment */}
                <div role="group" aria-labelledby="pay-h" className="border-t border-line pt-4">
                  <p id="pay-h" className="mb-2 text-sm font-medium text-ink">Payment</p>
                  {PAYMENTS_LIVE ? (
                    <>
                      <div className="segmented grid w-full grid-cols-2">
                        {(["venue", "online"] as const).map((m) => (
                          <button key={m} type="button" aria-pressed={payMode === m} onClick={() => setPayMode(m)} className="min-h-10">
                            {m === "online" ? "Pay now (UPI)" : "Pay at venue"}
                          </button>
                        ))}
                      </div>
                      <p className="hint">{payMode === "online" ? "Pay securely now; the slot is confirmed instantly." : "Your slot is held; pay at the counter before you play."}</p>
                    </>
                  ) : (
                    <p className="flex items-start gap-2 rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">
                      <Icon name="store" size={16} className="mt-0.5 shrink-0 text-ink-3" />
                      <span>
                        <span className="font-semibold text-ink">Pay at the venue.</span> Your slot is held for you; pay at the counter before you play. Nothing is charged online.
                      </span>
                    </p>
                  )}
                  {!user && <p className="hint">You&apos;ll log in first.</p>}
                  {needsContact && (
                    <div className="mt-3">
                      <label htmlFor="bk-contact" className="label">
                        Your phone number
                      </label>
                      <input id="bk-contact" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="10-digit mobile" value={contact} onChange={(e) => setContact(e.target.value)} className="input" />
                      <p className="hint">Only the venue sees it, to reach you about your booking. Saved to your account.</p>
                    </div>
                  )}
                </div>
              </div>

              {/* action: fixed above the tab bar on phones, the panel's footer on wider screens */}
              <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-line bg-surface px-4 py-3 md:static md:z-auto md:shrink-0 md:rounded-b-lg md:bg-subtle/50 md:px-5 md:py-4">
                {err && (
                  <p role="alert" className="mb-2 flex items-start gap-1.5 text-sm font-medium text-danger">
                    <Icon name="alert" size={16} className="mt-0.5" />
                    {err}
                  </p>
                )}
                <div className="flex items-center gap-3 md:flex-col md:items-stretch">
                  <div className="min-w-0 flex-1 md:flex md:items-baseline md:justify-between">
                    <p className="truncate text-xs text-ink-3 md:hidden">
                      {rangeLabel(selection.start, selection.hours)} · {court.name}
                    </p>
                    <p className="hidden text-sm text-ink-2 md:block">Total</p>
                    <p className="md:text-right">
                      <span className="block text-xl font-semibold tabular-nums text-ink">{rupees(amount)}</span>
                      {people > 1 && <span className="block text-xs tabular-nums text-ink-3">your share {rupees(share)}</span>}
                    </p>
                  </div>
                  <button type="button" disabled={phase !== "idle"} onClick={book} className="btn-accent btn-lg shrink-0 md:w-full">
                    {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-ink/30 border-t-ink" />}
                    {actionLabel}
                  </button>
                </div>
              </div>
            </>
          )}
        </aside>
      </div>

      {/* confirmation */}
      <AnimatePresence>
        {phase === "done" && done && (
          <>
            <ModalEffects onClose={() => setPhase("idle")} />
            <motion.div className="fixed inset-0 z-[70] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={() => setPhase("idle")} />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="booked-h"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className="fixed inset-x-0 bottom-0 z-[71] rounded-t-xl bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-6 shadow-pop sm:inset-x-4 sm:bottom-auto sm:top-1/2 sm:mx-auto sm:max-w-sm sm:-translate-y-1/2 sm:rounded-xl sm:pb-6"
            >
              <span className="grid size-12 place-items-center rounded-full bg-success-soft text-success">
                <Icon name="check" size={24} strokeWidth={2.25} />
              </span>
              <h2 id="booked-h" className="mt-4 text-xl font-semibold text-ink">You&apos;re booked!</h2>
              <p className="mt-1 text-ink-2">{venue.name}</p>
              <dl className="mt-4 divide-y divide-line rounded-md border border-line text-sm">
                <div className="flex justify-between gap-3 px-3 py-2.5">
                  <dt className="text-ink-3">Slot</dt>
                  <dd className="text-right font-medium text-ink">{done.label}</dd>
                </div>
                <div className="flex justify-between gap-3 px-3 py-2.5">
                  <dt className="text-ink-3">{done.mode === "online" ? "Paid online" : "Pay at venue"}</dt>
                  <dd className="font-semibold tabular-nums text-ink">{rupees(done.amount)}</dd>
                </div>
                {done.share < done.amount && (
                  <div className="flex justify-between gap-3 px-3 py-2.5">
                    <dt className="text-ink-3">Each friend owes you</dt>
                    <dd className="font-semibold tabular-nums text-ink">{rupees(done.share)}</dd>
                  </div>
                )}
              </dl>
              <div className="mt-5">
                <p className="mb-2 text-sm font-medium text-ink">Tell your team</p>
                <ShareButtons what="booking" path={`/play/${venue.slug}`} text={`Booked ${venue.name}: ${done.label}. Coming? 🏏`} />
              </div>
              <div className="mt-4 space-y-2">
                {done.share < done.amount && (
                  <a href={whatsappShare(`Booked ${done.label} at ${venue.name} 🏟️ Your share is ${rupees(done.share)}. Send it to me on UPI 🙏`)} target="_blank" rel="noreferrer" className="btn-secondary w-full">
                    <WhatsAppIcon size={18} className="text-[#128C7E]" />
                    Ask friends for their share
                  </a>
                )}
                <Link href="/bookings" ref={focusOnMount} className="btn-primary w-full">View my bookings</Link>
                <button type="button" onClick={() => setPhase("idle")} className="btn-ghost w-full">Book another slot</button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </main>
  );
}
