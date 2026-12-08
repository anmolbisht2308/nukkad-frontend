"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Auth";
import { api, ApiError } from "@/lib/api";
import { mapsLink } from "@/lib/format";
import { rupees } from "@/lib/pay";
import { hourLabel, longDate, rangeLabel, SPORT_META, whatsappShare, type Booking } from "@/lib/play";
import { toast } from "@/components/ui/Toast";
import { ShareButtons } from "@/components/ui/Share";
import { Icon, WhatsAppIcon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, PageHeader, Segmented } from "@/components/ui/Primitives";

const STATUS: Record<Booking["status"], { label: string; cls: string }> = {
  pending: { label: "Pending", cls: "badge-warning" },
  confirmed: { label: "Confirmed", cls: "badge-success" },
  cancelled: { label: "Cancelled", cls: "badge" },
  completed: { label: "Completed", cls: "badge-info" },
  no_show: { label: "No-show", cls: "badge-danger" },
};

function paymentBadge(b: Booking) {
  if (b.payment.status === "refund_due") return { label: "Refund on its way", cls: "badge-info" };
  if (b.payment.mode === "online") return { label: "Paid online", cls: "badge-success" };
  if (b.payment.status === "paid") return { label: "Paid at venue", cls: "badge-success" };
  return { label: "Pay at venue", cls: "badge-warning" };
}

/** The day block on the left of a booking: "Thu / 3 Dec" (or Today/Tomorrow). */
function DateBlock({ date, muted }: { date: string; muted: boolean }) {
  const d = new Date(`${date}T00:00:00Z`);
  const top = longDate(date);
  const relative = top === "Today" || top === "Tomorrow";
  return (
    <div className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-md border px-1 py-2 text-center ${muted ? "border-line bg-subtle text-ink-3" : "border-line bg-subtle text-ink"}`}>
      <span className="text-xs font-medium text-ink-3">{relative ? top : d.toLocaleDateString("en-IN", { weekday: "short", timeZone: "UTC" })}</span>
      <span className="text-xl font-semibold leading-tight tabular-nums">{d.getUTCDate()}</span>
      <span className="text-xs text-ink-3">{d.toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span>
    </div>
  );
}

function HostForm({ b, onDone }: { b: Booking; onDone: () => void }) {
  const [open, setOpen] = useState(false);
  const [spots, setSpots] = useState(2);
  const [price, setPrice] = useState(Math.round(b.amount / (b.participants.length + 2) / 10) * 10);
  const [skill, setSkill] = useState("any");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const id = `host-${b._id}`;

  if (!open)
    return (
      <div className="flex flex-col gap-3 rounded-md bg-subtle px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-ink-2">Short of players? Post this slot as an open game and let others join.</p>
        <button type="button" onClick={() => setOpen(true)} className="btn-secondary w-full shrink-0 sm:w-auto">
          <Icon name="users" size={16} />
          Find players
        </button>
      </div>
    );

  return (
    <form
      aria-labelledby={`${id}-h`}
      className="rounded-md border border-line p-3 sm:p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setErr(null);
        setBusy(true);
        try {
          await api("/api/play/games", { body: { bookingId: b._id, spots, pricePerHead: price, skill, note: note || undefined } });
          toast.success("Open game posted", { emoji: "🙋", description: `Looking for ${spots} player${spots > 1 ? "s" : ""}. Share it below so people can join.` });
          onDone();
        } catch (x) {
          setErr((x as ApiError).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p id={`${id}-h`} className="font-semibold text-ink">Host an open game</p>
      <p className="hint mt-0.5">Players near you can see it on the Play page and join.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={`${id}-spots`} className="label">Players needed</label>
          <input id={`${id}-spots`} type="number" inputMode="numeric" min={1} max={20} value={spots} onChange={(e) => setSpots(Number(e.target.value))} className="input" />
        </div>
        <div>
          <label htmlFor={`${id}-price`} className="label">Price per head (₹)</label>
          <input id={`${id}-price`} type="number" inputMode="numeric" min={0} value={price} onChange={(e) => setPrice(Number(e.target.value))} className="input" />
        </div>
        <div>
          <label htmlFor={`${id}-skill`} className="label">Level</label>
          <select id={`${id}-skill`} value={skill} onChange={(e) => setSkill(e.target.value)} className="input">
            <option value="any">Any</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
        </div>
      </div>
      <div className="mt-4">
        <label htmlFor={`${id}-note`} className="label">Note <span className="font-normal text-ink-3">(optional)</span></label>
        <input id={`${id}-note`} value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="e.g. tennis ball, 6 per side" className="input" />
      </div>
      {err && <p role="alert" className="field-error">{err}</p>}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost w-full sm:w-auto">
          Discard
        </button>
        <button disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? "Posting…" : "Post open game"}</button>
      </div>
    </form>
  );
}

function BookingCard({ b, reload }: { b: Booking; reload: () => void }) {
  const label = `${longDate(b.date)}, ${rangeLabel(b.startHour, b.hours)}`;
  const live = b.status === "confirmed" && b.upcoming;
  const friends = b.participants.slice(1);
  const status = STATUS[b.status];
  const payment = paymentBadge(b);
  const muted = b.status === "cancelled" || !b.upcoming;
  const paidCount = friends.filter((p) => p.paid).length;
  const [busy, setBusy] = useState(false);

  const cancel = async () => {
    if (!window.confirm("Cancel this booking? Free cancellation up to 2 hours before start.")) return;
    setBusy(true);
    try {
      await api(`/api/play/bookings/${b._id}/cancel`, { method: "POST" });
      toast.info("Booking cancelled", { description: `${b.business.name} · ${label}` });
      reload();
    } catch (x) {
      toast.error(x);
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="panel">
      <div className="flex gap-3 p-4 sm:gap-4 sm:p-5">
        <DateBlock date={b.date} muted={muted} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
            <p className="font-semibold tabular-nums text-ink">
              {hourLabel(b.startHour)} – {hourLabel(b.startHour + b.hours)}
              <span className="font-normal text-ink-3"> · {b.hours} hr</span>
            </p>
            <p className="font-semibold tabular-nums text-ink">{rupees(b.amount)}</p>
          </div>
          <Link href={`/play/${b.business.slug}`} className="mt-0.5 block font-medium text-ink hover:underline">
            {b.business.name}
          </Link>
          <p className="text-sm text-ink-2">
            <span aria-hidden>{SPORT_META[b.court.sport].emoji} </span>
            {b.court.name} · {b.business.area}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className={status.cls}>{status.label}</span>
            {b.status !== "cancelled" || b.payment.status === "refund_due" ? <span className={payment.cls}>{payment.label}</span> : null}
            {friends.length > 0 && b.status !== "cancelled" && (
              <span className={paidCount === friends.length ? "badge-success" : "badge"}>
                Split · {paidCount}/{friends.length} paid
              </span>
            )}
          </div>
        </div>
      </div>

      {friends.length > 0 && b.status !== "cancelled" && (
        <div className="border-t border-line px-4 py-3 sm:px-5">
          <p className="text-sm font-medium text-ink">
            Split <span className="font-normal text-ink-3">· {rupees(b.participants[0].share)} each · tap a name to mark paid</span>
          </p>
          <ul className="mt-1">
            {friends.map((p, k) => (
              <li key={k} className="flex items-center gap-2 border-b border-line py-2 last:border-b-0">
                <button
                  type="button"
                  aria-pressed={p.paid}
                  onClick={async () => {
                    try {
                      await api(`/api/play/bookings/${b._id}/participants/${k + 1}/paid`, { method: "POST" });
                      reload();
                    } catch (x) {
                      toast.error(x);
                    }
                  }}
                  className="flex min-h-10 min-w-0 flex-1 items-center gap-2.5 rounded-md text-left text-sm hover:bg-subtle"
                  title="Tap to mark paid / unpaid"
                >
                  <span className={`grid size-5 shrink-0 place-items-center rounded-sm border ${p.paid ? "border-success bg-success text-white" : "border-line-strong bg-surface"}`}>
                    {p.paid && <Icon name="check" size={13} strokeWidth={2.5} />}
                  </span>
                  <span className="min-w-0 flex-1 py-1">
                    <span className="block break-words font-medium text-ink">{p.name}</span>
                    <span className={`block text-xs tabular-nums ${p.paid ? "text-success" : "text-ink-3"}`}>{p.paid ? "Paid" : `Owes ${rupees(p.share)}`}</span>
                  </span>
                </button>
                {!p.paid && (
                  <a
                    href={whatsappShare(`Hey ${p.name}! Booked ${b.court.name} at ${b.business.name}, ${label} 🏟️ Your share is ${rupees(p.share)}. Please send it on UPI 🙏`)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-ghost btn-sm min-h-10 shrink-0 px-2.5"
                    aria-label={`Remind ${p.name} on WhatsApp`}
                  >
                    <WhatsAppIcon size={16} className="text-[#128C7E]" />
                    <span className="hidden xs:inline">Remind</span>
                  </a>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {(live || b.game) && (
        <div className="space-y-3 border-t border-line px-4 py-3 sm:px-5 sm:py-4">
          {b.game && b.game.status !== "cancelled" ? (
            <p className="flex items-center gap-2 rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">
              <Icon name="users" size={16} className="text-ink-3" />
              <span>
                Open game: <b className="font-semibold tabular-nums text-ink">{b.game.players.length}/{b.game.spots}</b> joined
              </span>
              {b.game.status === "full" && <span className="badge-success ml-auto">Full</span>}
            </p>
          ) : null}
          {b.game && b.game.status === "open" && live && (
            <div>
              <p className="mb-2 text-sm text-ink-2">Share it in your WhatsApp groups so players can join.</p>
              <ShareButtons
                what="game"
                path={`/play#game-${b.game._id}`}
                text={`Need ${Math.max(1, b.game.spots - b.game.players.length)} more for ${SPORT_META[b.court.sport].label.toLowerCase()} at ${b.business.name}, ${label}. ${b.game.pricePerHead ? `${rupees(b.game.pricePerHead)}/head.` : "Free."} Join on Nukkad:`}
              />
            </div>
          )}
          {b.game && b.game.status !== "cancelled" ? null : (
            live && <HostForm b={b} onDone={reload} />
          )}
          {live && (
            <div className="flex gap-2">
              {b.business.location && (
                <a href={mapsLink(b.business.location.coordinates)} target="_blank" rel="noreferrer" className="btn-secondary flex-1 sm:flex-none">
                  <Icon name="navigation" size={16} />
                  Directions
                </a>
              )}
              <button type="button" disabled={busy} onClick={cancel} className="btn-danger flex-1 sm:ml-auto sm:flex-none">
                Cancel booking
              </button>
            </div>
          )}
        </div>
      )}
    </li>
  );
}

function ListSkeleton() {
  return (
    <ul className="space-y-3" aria-hidden>
      {[0, 1].map((k) => (
        <li key={k} className="panel flex gap-4 p-4 sm:p-5">
          <div className="skeleton h-[4.5rem] w-16 shrink-0" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="skeleton h-4 w-1/3" />
            <div className="skeleton h-4 w-1/2" />
            <div className="skeleton h-3 w-2/5" />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function BookingsPage() {
  const { user, ready, withLogin } = useAuth();
  const [items, setItems] = useState<Booking[] | null>(null);
  const [error, setError] = useState(false);
  const [tab, setTab] = useState<"upcoming" | "past">("upcoming");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!user) return;
    api<{ items: Booking[] }>("/api/play/bookings/me")
      .then((r) => {
        setItems(r.items);
        setError(false);
      })
      .catch(() => setError(true));
  }, [user, tick]);

  const reload = () => setTick((t) => t + 1);
  const isUpcoming = (b: Booking) => b.upcoming && b.status !== "cancelled";
  const upcoming = (items ?? []).filter(isUpcoming).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = (items ?? []).filter((b) => !isUpcoming(b));
  const shown = tab === "upcoming" ? upcoming : past;

  return (
    <main className="page-narrow">
      <PageHeader
        title="My bookings"
        description="Your turf and court slots, who has paid their share, and open games you're hosting."
        actions={
          user ? (
            <Link href="/play" className="btn-secondary w-full sm:w-auto">
              <Icon name="plus" size={16} />
              Book a slot
            </Link>
          ) : undefined
        }
      />

      {ready && !user && (
        <EmptyState
          className="mt-8"
          icon="lock"
          title="Log in to see your bookings"
          body="Your turf and court bookings, split payments and open games live here."
          action={<button onClick={() => withLogin()} className="btn-primary">Log in</button>}
        />
      )}

      {user && (
        <>
          <Segmented
            className="mt-6"
            label="Bookings"
            value={tab}
            onChange={setTab}
            options={[
              { value: "upcoming", label: "Upcoming", count: items ? upcoming.length : undefined },
              { value: "past", label: "Past", count: items ? past.length : undefined },
            ]}
          />
          <div className="mt-4" role="tabpanel" aria-label={tab === "upcoming" ? "Upcoming bookings" : "Past bookings"}>
            {error && !items ? (
              <ErrorState message="Couldn't load your bookings." onRetry={reload} />
            ) : !items ? (
              <ListSkeleton />
            ) : shown.length === 0 ? (
              <EmptyState
                icon="calendar"
                title={tab === "upcoming" ? "Nothing booked yet" : "No past bookings"}
                body={tab === "upcoming" ? "Find a free slot at a turf or court near you. It takes under a minute." : "Bookings you've played or cancelled will show up here."}
                action={<Link href="/play" className="btn-primary">Book a turf</Link>}
              />
            ) : (
              <ul className="space-y-3">
                {shown.map((b) => (
                  <BookingCard key={b._id} b={b} reload={reload} />
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </main>
  );
}
