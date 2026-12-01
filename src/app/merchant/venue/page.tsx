"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { useAuth } from "@/components/Auth";
import { api, ApiError, type Theme } from "@/lib/api";
import { rupees } from "@/lib/pay";
import { dateChip, hourLabel, longDate, nextDays, rangeLabel, SPORT_META, type Court, type Sport } from "@/lib/play";
import { toast } from "@/components/ui/Toast";
import { ModalEffects } from "@/components/ui/overlay";
import { Icon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, ErrorState, PageHeader } from "@/components/ui/Primitives";

type CalBooking = {
  _id: string;
  isStart: boolean;
  startHour: number;
  hours: number;
  source: "app" | "walkin" | "blocked";
  status: string;
  amount: number;
  name: string;
  phone?: string;
  players: number;
  payment: { mode: string; status: string };
  note?: string;
};
type CalSlot = { hour: number; price: number; peak: boolean; past: boolean; booking: CalBooking | null };
type CalCourt = { _id: string; name: string; sport: Sport; slots: CalSlot[] };
type Calendar = { date: string; courts: CalCourt[] };
type Summary = { bookings: number; walkins: number; revenue: number; collected: number; noShows: number; utilisation: number; bookedHours: number; totalHours: number };
type VenueLite = { _id: string; slug: string; name: string; emoji: string; theme: Theme; area: string };
type Modal = { kind: "new"; courtId: string; courtName: string; hour: number; free: number } | { kind: "booking"; courtName: string; b: CalBooking };

/* Each booking state has a word (shown in the cell and the legend) and a tint; the word is the signal, the tint helps scanning. */
type Kind = "app" | "walkin" | "pending" | "played" | "noshow" | "blocked";
const KIND: Record<Kind, { label: string; cell: string; badge: string }> = {
  app: { label: "App booking", cell: "border-success/30 bg-success-soft", badge: "badge-success" },
  walkin: { label: "Walk-in", cell: "border-accent/35 bg-accent-soft", badge: "badge-accent" },
  pending: { label: "Awaiting payment", cell: "border-warning/30 bg-warning-soft", badge: "badge-warning" },
  played: { label: "Played", cell: "border-info/25 bg-info-soft", badge: "badge-info" },
  noshow: { label: "No-show", cell: "border-danger/25 bg-danger-soft", badge: "badge-danger" },
  blocked: { label: "Blocked", cell: "border-line-strong bg-subtle", badge: "badge" },
};
const kindOf = (b: CalBooking): Kind =>
  b.source === "blocked" ? "blocked" : b.status === "completed" ? "played" : b.status === "no_show" ? "noshow" : b.status === "pending" ? "pending" : b.source === "walkin" ? "walkin" : "app";

/** A small up-arrow marks peak-hour prices (an icon, so the cell's text stays just the price). */
const PeakMark = () => <Icon name="arrowRight" size={13} strokeWidth={2.25} className="-rotate-90 text-accent-ink" />;

/* ───────── one slot cell (shared by the phone list and the desktop grid) ───────── */

function SlotCell({ s, court, onOpen, onNew, tall }: { s: CalSlot; court: CalCourt; onOpen: (b: CalBooking) => void; onNew: () => void; tall?: boolean }) {
  const b = s.booking;
  const h = tall ? "min-h-14" : "min-h-12";
  if (b) {
    const k = KIND[kindOf(b)];
    if (!b.isStart)
      return (
        <button onClick={() => onOpen(b)} aria-label={`Continued booking, ${hourLabel(s.hour)}`} className={`flex w-full items-center gap-1.5 rounded-md border border-dashed px-3 text-left text-xs text-ink-3 ${h} ${k.cell}`}>
          <Icon name="arrowRight" size={12} className="rotate-90" /> Continued
        </button>
      );
    return (
      <button onClick={() => onOpen(b)} className={`flex w-full flex-col justify-center rounded-md border px-3 py-1.5 text-left text-xs transition-colors hover:border-ink/40 ${h} ${k.cell}`}>
        <span className="block w-full truncate text-sm font-semibold text-ink">{b.source === "blocked" ? b.note ?? "Blocked" : b.name}</span>
        <span className="block w-full truncate text-ink-2">
          {k.label}
          {b.source !== "blocked" && ` · ${rupees(b.amount)} · ${b.payment.status === "paid" ? "paid" : "due"}`}
        </span>
      </button>
    );
  }
  if (s.past)
    return (
      <button disabled className={`flex w-full items-center rounded-md bg-subtle/60 px-3 text-xs text-ink-3 ${h}`}>
        Past
      </button>
    );
  return (
    <button
      onClick={onNew}
      aria-label={`${court.name}, ${hourLabel(s.hour)}: free, ${rupees(s.price)}${s.peak ? " peak price" : ""}. Add a walk-in or block`}
      className={`group flex w-full items-center justify-between gap-2 rounded-md border border-line bg-surface px-3 text-left text-sm tabular-nums text-ink-2 transition-colors hover:border-ink hover:text-ink ${h}`}
    >
      <span className="inline-flex items-center gap-1">
        {rupees(s.price)}
        {s.peak && <PeakMark />}
      </span>
      <Icon name="plus" size={16} className="text-ink-3 group-hover:text-ink" />
    </button>
  );
}

/* ───────── dialog shell: bottom sheet on phones, centred on larger screens ───────── */

function Dialog({ title, eyebrow, onClose, children, wide }: { title: ReactNode; eyebrow?: ReactNode; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    (el.querySelector<HTMLElement>("[data-autofocus]") ?? el).focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const f = [...el.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), select, textarea")];
      if (!f.length) return;
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    el.addEventListener("keydown", trap);
    return () => el.removeEventListener("keydown", trap);
  }, []);
  return (
    <>
      <ModalEffects onClose={onClose} />
      <motion.div className="fixed inset-0 z-[70] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }} onClick={onClose} />
      <div className="pointer-events-none fixed inset-0 z-[71] flex items-end justify-center sm:items-center sm:p-6">
        <motion.div
          ref={ref}
          role="dialog"
          aria-modal="true"
          aria-labelledby={id}
          tabIndex={-1}
          initial={{ y: 24, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 24, opacity: 0 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
          className={`pointer-events-auto flex max-h-[88dvh] w-full flex-col rounded-t-xl bg-surface shadow-pop outline-none sm:rounded-xl ${wide ? "sm:max-w-xl" : "sm:max-w-md"}`}
        >
          <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              {eyebrow && <p className="text-sm text-ink-3">{eyebrow}</p>}
              <h2 id={id} className="text-xl font-semibold tracking-tight text-ink">{title}</h2>
            </div>
            <button onClick={onClose} aria-label="Close" className="btn-icon -mr-1.5 shrink-0">
              <Icon name="x" size={18} />
            </button>
          </div>
          <div className="overflow-y-auto px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 sm:pb-5">{children}</div>
        </motion.div>
      </div>
    </>
  );
}

/* ───────── pricing ───────── */

const HOURS_0_24 = Array.from({ length: 25 }, (_, h) => h);
const hourOpt = (h: number) => (h === 0 ? "12 AM (midnight)" : h === 24 ? "12 AM (end of day)" : hourLabel(h));

function CourtEditor({ court, onSaved }: { court: Court; onSaved: () => void }) {
  const [f, setF] = useState({ pricePerHour: court.pricePerHour, peakPricePerHour: court.peakPricePerHour, peakFrom: court.peakFrom, peakTo: court.peakTo, openHour: court.openHour, closeHour: court.closeHour, active: court.active });
  const [busy, setBusy] = useState(false);
  const id = useId();
  const num = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: Number(e.target.value) });
  const hourSelect = (k: "peakFrom" | "peakTo" | "openHour" | "closeHour", label: string, min: number, max: number) => (
    <div>
      <label htmlFor={`${id}-${k}`} className="label">{label}</label>
      <select id={`${id}-${k}`} value={f[k]} onChange={num(k)} className="input">
        {HOURS_0_24.filter((h) => h >= min && h <= max).map((h) => (
          <option key={h} value={h}>{hourOpt(h)}</option>
        ))}
      </select>
    </div>
  );
  return (
    <form
      className="border-b border-line py-5 first:pt-0 last:border-b-0 last:pb-0"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(`/api/venue/courts/${court._id}`, { method: "PATCH", body: f });
          toast.success(`${court.name} saved`, { description: `₹${f.pricePerHour}/hr · peak ₹${f.peakPricePerHour}/hr` });
          onSaved();
        } catch (x) {
          toast.error(x);
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset>
        <div className="flex items-center justify-between gap-3">
          <legend className="font-semibold text-ink">
            <span aria-hidden>{SPORT_META[court.sport].emoji}</span> {court.name}
          </legend>
          <label className="inline-flex min-h-10 items-center gap-2 text-sm text-ink-2">
            <input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="size-4 accent-ink" /> Bookable
          </label>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-4">
          <div>
            <label htmlFor={`${id}-price`} className="label">Price per hour (₹)</label>
            <input id={`${id}-price`} type="number" inputMode="numeric" min={0} value={f.pricePerHour} onChange={num("pricePerHour")} className="input tabular-nums" />
          </div>
          <div>
            <label htmlFor={`${id}-peak`} className="label">Peak price (₹)</label>
            <input id={`${id}-peak`} type="number" inputMode="numeric" min={0} value={f.peakPricePerHour} onChange={num("peakPricePerHour")} className="input tabular-nums" />
          </div>
          {hourSelect("peakFrom", "Peak from", 0, 24)}
          {hourSelect("peakTo", "Peak until", 0, 24)}
          {hourSelect("openHour", "Opens", 0, 23)}
          {hourSelect("closeHour", "Closes", 1, 24)}
        </div>
        <button disabled={busy} className="btn-secondary mt-4 w-full sm:w-auto">{busy ? "Saving…" : `Save ${court.name}`}</button>
      </fieldset>
    </form>
  );
}

/* ───────── page ───────── */

export default function VenueDashboard() {
  const { user, ready, withLogin } = useAuth();
  const allowed = user?.role === "merchant" || user?.role === "admin";
  const days = useMemo(() => nextDays(7), []);
  const [venues, setVenues] = useState<VenueLite[] | null>(null);
  const [venueId, setVenueId] = useState<string | null>(null);
  const [date, setDate] = useState(days[0]);
  const [cal, setCal] = useState<Calendar | null>(null);
  const [calErr, setCalErr] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [courts, setCourts] = useState<Court[]>([]);
  const [tick, setTick] = useState(0);
  const [modal, setModal] = useState<Modal | null>(null);
  const [showPricing, setShowPricing] = useState(false);
  const [phoneCourt, setPhoneCourt] = useState<string | null>(null);

  // modal form state
  const [mode, setMode] = useState<"walkin" | "block">("walkin");
  const [hours, setHours] = useState(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [paid, setPaid] = useState(true);
  const [reason, setReason] = useState("Maintenance");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    api<{ items: VenueLite[] }>("/api/venue/venues")
      .then((r) => {
        setVenues(r.items);
        setVenueId((v) => v ?? r.items[0]?._id ?? null);
      })
      .catch(() => setVenues([]));
  }, [allowed]);

  useEffect(() => {
    if (!venueId || !allowed) return;
    const q = `business=${venueId}&date=${date}`;
    api<Calendar>(`/api/venue/calendar?${q}`)
      .then((c) => {
        setCal(c);
        setCalErr(false);
      })
      .catch(() => setCalErr(true));
    api<Summary>(`/api/venue/summary?${q}`).then(setSummary).catch(() => {});
    api<{ items: Court[] }>(`/api/venue/courts?business=${venueId}`).then((r) => setCourts(r.items)).catch(() => {});
  }, [venueId, date, tick, allowed]);

  const reload = () => setTick((t) => t + 1);
  const venue = venues?.find((v) => v._id === venueId);
  const view = cal?.date === date ? cal : null;
  const hoursRange = view && view.courts.length ? Array.from(new Set(view.courts.flatMap((c) => c.slots.map((s) => s.hour)))).sort((a, b) => a - b) : [];
  const shownCourt = view ? (view.courts.find((c) => c._id === phoneCourt) ?? view.courts[0]) : undefined;

  const openNew = (courtId: string, courtName: string, hour: number) => {
    const c = view?.courts.find((x) => x._id === courtId);
    let free = 0;
    while (free < 4 && c?.slots.find((s) => s.hour === hour + free && !s.booking)) free++;
    setMode("walkin");
    setHours(1);
    setName("");
    setPhone("");
    setPaid(true);
    setReason("Maintenance");
    setErr(null);
    setModal({ kind: "new", courtId, courtName, hour, free });
  };

  const saveNew = async () => {
    if (modal?.kind !== "new") return;
    setErr(null);
    setBusy(true);
    try {
      const base = { courtId: modal.courtId, date, startHour: modal.hour, hours };
      if (mode === "walkin") await api("/api/venue/walkin", { body: { ...base, name: name || "Walk-in", phone: phone || undefined, paid } });
      else await api("/api/venue/block", { body: { ...base, reason } });
      setModal(null);
      if (mode === "walkin") toast.success("Walk-in added", { emoji: "🏏", description: `${modal.courtName} · ${hours}h` });
      else toast.success("Slot blocked", { emoji: "🚧", description: `${modal.courtName} · ${reason}` });
      reload();
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const setStatus = async (b: CalBooking, status: "completed" | "no_show" | "cancelled") => {
    setErr(null);
    setBusy(true);
    try {
      await api(`/api/venue/bookings/${b._id}`, { method: "PATCH", body: { status } });
      setModal(null);
      if (status === "completed") toast.success("Marked as played", { emoji: "✅" });
      else if (status === "no_show") toast.info("Marked as no-show", { emoji: "👻" });
      else toast.info("Booking cancelled", { description: "The slot is free again." });
      reload();
    } catch (x) {
      setErr((x as ApiError).message);
    } finally {
      setBusy(false);
    }
  };

  const openBooking = (courtName: string) => (b: CalBooking) => {
    setErr(null);
    setModal({ kind: "booking", courtName, b });
  };

  if (ready && !user)
    return (
      <main className="page-narrow">
        <div className="mx-auto flex max-w-sm flex-col items-center pt-8 text-center">
          <span className="grid size-12 place-items-center rounded-lg bg-subtle text-ink-2"><Icon name="calendar" size={22} /></span>
          <h1 className="page-title mt-4">Venue calendar</h1>
          <p className="page-desc">Log in with your venue&apos;s number to see bookings and add walk-ins.</p>
          <button onClick={() => withLogin()} className="btn-primary btn-lg mt-6 w-full sm:w-auto">Log in</button>
        </div>
      </main>
    );
  if (ready && user && !allowed)
    return (
      <main className="page-narrow">
        <div className="mx-auto flex max-w-sm flex-col items-center pt-8 text-center">
          <span className="grid size-12 place-items-center rounded-lg bg-subtle text-ink-2"><Icon name="calendar" size={22} /></span>
          <h1 className="page-title mt-4">Not a venue account</h1>
          <p className="page-desc">This number isn&apos;t linked to a sports venue yet.</p>
          <Link href="/list" className="btn-secondary mt-6">List your venue</Link>
        </div>
      </main>
    );

  const sel = (d: string) => d === date;

  return (
    <main className="page">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1">
            <Link href="/merchant" className="link">Business dashboard</Link>
            <Icon name="chevronRight" size={14} className="text-ink-3" />
            <span>Venue calendar</span>
          </span>
        }
        title={
          venue ? (
            <span className="flex items-center gap-3">
              <BizAvatar b={venue} size={40} />
              <span className="min-w-0 break-words">{venue.name}</span>
            </span>
          ) : venues?.length === 0 ? (
            "Venue calendar"
          ) : (
            <><span className="sr-only">Loading…</span><span aria-hidden className="skeleton inline-block h-8 w-56 align-middle" /></>
          )
        }
        actions={
          venues && venues.length > 0 ? (
            <>
              {venues.length > 1 && (
                <select aria-label="Choose venue" value={venueId ?? ""} onChange={(e) => setVenueId(e.target.value)} className="input min-h-10 w-full py-1.5 text-sm sm:w-auto sm:max-w-[14rem]">
                  {venues.map((v) => (
                    <option key={v._id} value={v._id}>{v.name}</option>
                  ))}
                </select>
              )}
              <button onClick={() => setShowPricing(true)} className="btn-secondary">
                <Icon name="settings" size={16} /> Courts &amp; pricing
              </button>
            </>
          ) : undefined
        }
      />

      {venues?.length === 0 ? (
        <EmptyState className="mt-8" icon="calendar" title="No sports venue on this account yet" body="List your turf or court and its calendar shows up here." action={<Link href="/list" className="btn-primary">List your venue</Link>} />
      ) : (
        <>
          {/* date strip */}
          <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Choose a day">
            {days.map((d) => {
              const c = dateChip(d);
              const on = sel(d);
              return (
                <button
                  key={d}
                  onClick={() => setDate(d)}
                  aria-pressed={on}
                  className={`flex min-h-14 w-14 shrink-0 flex-col items-center justify-center rounded-md border transition-colors ${on ? "border-ink bg-ink text-white" : "border-line bg-surface text-ink hover:border-line-strong"}`}
                >
                  <span className={`text-xs ${on ? "text-white/80" : "text-ink-3"}`}>{c.top}</span>
                  <span className="text-lg font-semibold tabular-nums leading-tight">{c.bottom}</span>
                </button>
              );
            })}
          </div>

          {/* day summary */}
          <section aria-label={`Summary for ${longDate(date)}`} className="mt-6">
            {summary ? (
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-5">
                {[
                  [rupees(summary.revenue), `Revenue · ${longDate(date)}`],
                  [rupees(summary.collected), "Collected"],
                  [summary.bookings, `Bookings (${summary.walkins} walk-in)`],
                  [`${summary.utilisation}%`, `Utilisation · ${summary.bookedHours}/${summary.totalHours} hrs`],
                  [summary.noShows, "No-shows"],
                ].map(([n, l], i) => (
                  <div key={i} className={`bg-surface px-4 py-3 ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}>
                    <p className="text-xl font-semibold tabular-nums tracking-tight text-ink">{n}</p>
                    <p className="stat-label">{l}</p>
                  </div>
                ))}
              </div>
            ) : (
              <div aria-hidden className="skeleton h-[4.25rem] w-full rounded-lg" />
            )}
          </section>

          {/* legend */}
          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-3.5 w-5 rounded-sm border border-line bg-surface" /> Free (tap to add)
            </span>
            {(Object.keys(KIND) as Kind[]).map((k) => (
              <span key={k} className={KIND[k].badge}>{KIND[k].label}</span>
            ))}
            <span className="inline-flex items-center gap-1">
              <PeakMark /> Peak price
            </span>
          </div>

          {calErr && !view ? (
            <div className="mt-4">
              <ErrorState message="Couldn't load the calendar." onRetry={reload} />
            </div>
          ) : !view ? (
            <div aria-hidden className="mt-4 space-y-2">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="skeleton h-12 w-full" />
              ))}
            </div>
          ) : view.courts.length === 0 ? (
            <EmptyState className="mt-4" icon="calendar" title="No courts yet" body="Add courts and their prices to start taking bookings." />
          ) : (
            <>
              {/* phones: one court at a time, hours as a list */}
              <section aria-label="Slots" className="mt-5 md:hidden">
                {view.courts.length > 1 ? (
                  <div role="group" aria-label="Court" className="segmented w-full">
                    {view.courts.map((c) => (
                      <button key={c._id} type="button" aria-pressed={c._id === shownCourt?._id} onClick={() => setPhoneCourt(c._id)} className="flex-1">
                        <span aria-hidden>{SPORT_META[c.sport].emoji}</span> {c.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <h2 className="section-title">
                    <span aria-hidden>{SPORT_META[view.courts[0].sport].emoji}</span> {view.courts[0].name}
                  </h2>
                )}
                {shownCourt && (
                  <ol className="mt-3 space-y-1.5">
                    {shownCourt.slots.map((s) => (
                      <li key={s.hour} className="flex items-stretch gap-3">
                        <span className="flex w-14 shrink-0 items-center justify-end text-sm tabular-nums text-ink-2">{hourLabel(s.hour)}</span>
                        <div className="min-w-0 flex-1">
                          <SlotCell s={s} court={shownCourt} tall onOpen={openBooking(shownCourt.name)} onNew={() => openNew(shownCourt._id, shownCourt.name, s.hour)} />
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </section>

              {/* tablets & desktops: courts as columns */}
              <section aria-label="Slots by court" className="panel mt-4 hidden overflow-x-auto p-3 md:block">
                <div className="grid gap-1.5" style={{ gridTemplateColumns: `4.5rem repeat(${view.courts.length}, minmax(9rem, 1fr))` }}>
                  <div />
                  {view.courts.map((c) => (
                    <div key={c._id} className="truncate px-1 pb-1.5 text-sm font-semibold text-ink">
                      <span aria-hidden>{SPORT_META[c.sport].emoji}</span> {c.name}
                    </div>
                  ))}
                  {hoursRange.map((h) => (
                    <div key={h} className="contents">
                      <div className="flex items-center justify-end pr-2 text-xs font-medium tabular-nums text-ink-3">{hourLabel(h)}</div>
                      {view.courts.map((c) => {
                        const s = c.slots.find((x) => x.hour === h);
                        if (!s) return <div key={c._id} aria-hidden className="rounded-md bg-subtle/50" />;
                        return <SlotCell key={c._id} s={s} court={c} onOpen={openBooking(c.name)} onNew={() => openNew(c._id, c.name, h)} />;
                      })}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}
        </>
      )}

      {/* booking dialogs */}
      <AnimatePresence>
        {modal && (
          <Dialog
            key="slot"
            onClose={() => setModal(null)}
            eyebrow={modal.kind === "new" ? `${modal.courtName} · ${longDate(date)}` : `${modal.courtName} · ${longDate(date)} · ${rangeLabel(modal.b.startHour, modal.b.hours)}`}
            title={modal.kind === "new" ? rangeLabel(modal.hour, hours) : modal.b.source === "blocked" ? `Blocked: ${modal.b.note ?? "no reason"}` : modal.b.name}
          >
            {modal.kind === "new" ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveNew();
                }}
              >
                <div role="group" aria-label="What to add" className="segmented w-full">
                  {(["walkin", "block"] as const).map((m) => (
                    <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className="flex-1">
                      {m === "walkin" ? "Walk-in" : "Block"}
                    </button>
                  ))}
                </div>

                <fieldset className="mt-4">
                  <legend className="label">Hours</legend>
                  <div className="flex gap-2">
                    {Array.from({ length: modal.free }, (_, k) => k + 1).map((n) => (
                      <button key={n} type="button" aria-pressed={hours === n} onClick={() => setHours(n)} aria-label={`${n} hour${n > 1 ? "s" : ""}`} className="chip min-h-10 min-w-10 justify-center tabular-nums">
                        {n}
                      </button>
                    ))}
                  </div>
                </fieldset>

                {mode === "walkin" ? (
                  <div className="mt-4 space-y-4">
                    <div>
                      <label htmlFor="w-name" className="label">Customer name</label>
                      <input id="w-name" data-autofocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name" className="input" />
                    </div>
                    <div>
                      <label htmlFor="w-phone" className="label">Phone <span className="font-normal text-ink-3">(optional)</span></label>
                      <input id="w-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="numeric" placeholder="Phone (optional)" className="input" />
                    </div>
                    <label className="flex min-h-10 items-center gap-2.5 text-sm text-ink">
                      <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-4 accent-ink" /> Paid at counter
                    </label>
                  </div>
                ) : (
                  <div className="mt-4">
                    <label htmlFor="b-reason" className="label">Reason</label>
                    <input id="b-reason" data-autofocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason" className="input" />
                    <p className="hint">Players can&apos;t book a blocked slot.</p>
                  </div>
                )}
                {err && <p role="alert" className="field-error">{err}</p>}
                <button disabled={busy} className="btn-primary btn-lg mt-5 w-full">{mode === "walkin" ? "Add walk-in" : "Block slot"}</button>
              </form>
            ) : (
              <>
                <p>
                  <span className={KIND[kindOf(modal.b)].badge}>{KIND[kindOf(modal.b)].label}</span>
                </p>
                {modal.b.source !== "blocked" && (
                  <dl className="mt-3 divide-y divide-line text-sm">
                    {modal.b.phone && (
                      <div className="flex justify-between gap-3 py-2.5">
                        <dt className="text-ink-3">Phone</dt>
                        <dd><a href={`tel:${modal.b.phone}`} className="link tabular-nums">{modal.b.phone}</a></dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-ink-3">Amount</dt>
                      <dd className="font-semibold tabular-nums text-ink">{rupees(modal.b.amount)}</dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-ink-3">Payment</dt>
                      <dd className="flex items-center gap-2 text-ink">
                        {modal.b.payment.mode === "online" ? "Online" : "At venue"}
                        <span className={modal.b.payment.status === "paid" ? "badge-success" : "badge-warning"}>{modal.b.payment.status}</span>
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-ink-3">Players</dt>
                      <dd className="tabular-nums text-ink">{modal.b.players}</dd>
                    </div>
                    <div className="flex justify-between gap-3 py-2.5">
                      <dt className="text-ink-3">Booked via</dt>
                      <dd className="text-ink">{modal.b.source === "app" ? "Nukkad app" : "Walk-in"}</dd>
                    </div>
                  </dl>
                )}
                <div className="mt-5 grid grid-cols-2 gap-2">
                  {modal.b.source !== "blocked" && modal.b.status === "confirmed" && (
                    <>
                      <button disabled={busy} onClick={() => setStatus(modal.b, "completed")} className="btn-primary">
                        <Icon name="check" size={16} /> Mark played
                      </button>
                      <button disabled={busy} onClick={() => setStatus(modal.b, "no_show")} className="btn-secondary">No-show</button>
                    </>
                  )}
                  {modal.b.status !== "cancelled" && modal.b.status !== "completed" && (
                    <button disabled={busy} onClick={() => setStatus(modal.b, "cancelled")} className="btn-danger col-span-2">
                      {modal.b.source === "blocked" ? "Unblock" : "Cancel & free slot"}
                    </button>
                  )}
                </div>
                {err && <p role="alert" className="field-error">{err}</p>}
              </>
            )}
          </Dialog>
        )}
      </AnimatePresence>

      {/* pricing dialog */}
      <AnimatePresence>
        {showPricing && (
          <Dialog key="pricing" wide onClose={() => setShowPricing(false)} title="Courts & pricing" eyebrow={venue?.name}>
            {courts.length === 0 ? (
              <p className="text-sm text-ink-3">No courts on this venue yet.</p>
            ) : (
              courts.map((c) => <CourtEditor key={c._id + tick} court={c} onSaved={reload} />)
            )}
          </Dialog>
        )}
      </AnimatePresence>
    </main>
  );
}
