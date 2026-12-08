"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Business } from "@/lib/api";
import { kindLabel, mapsLink, timeIST, whenIST } from "@/lib/format";
import { eventTheme, type EventDetail, type Stall } from "@/lib/host";
import { pay, PAYMENTS_LIVE, rupees, type PaymentOrder } from "@/lib/pay";
import { ShareButtons } from "@/components/ui/Share";
import { Icon } from "@/components/ui/Icon";
import { ErrorState, Meta } from "@/components/ui/Primitives";
import { useAuth } from "../Auth";
import { toast } from "@/components/ui/Toast";

function StallMap({ slug, title }: { slug: string; title: string }) {
  const { user, withLogin } = useAuth();
  const [stalls, setStalls] = useState<Stall[] | null>(null);
  const [err, setErr] = useState(false);
  const [mine, setMine] = useState<Business[]>([]);
  const [picked, setPicked] = useState<Stall | null>(null);
  const [biz, setBiz] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const isMerchant = user?.role === "merchant" || user?.role === "admin";

  useEffect(() => {
    api<{ stalls: Stall[] }>(`/api/host/events/${slug}/stalls`, { auth: false })
      .then((r) => {
        setErr(false);
        setStalls(r.stalls);
      })
      .catch(() => setErr(true));
  }, [slug, tick]);
  useEffect(() => {
    if (!isMerchant) return;
    api<{ items: Business[] }>("/api/merchant/businesses")
      .then((r) => {
        setMine(r.items);
        setBiz((b) => b || r.items.find((x) => x.kind === "food_truck" || x.kind === "street_stall")?._id || r.items[0]?._id || "");
      })
      .catch(() => {});
  }, [isMerchant]);

  if (err)
    return (
      <section aria-labelledby="stalls-title">
        <h2 id="stalls-title" className="section-title mb-3">
          Stall map
        </h2>
        <ErrorState message="Couldn't load the stall map." onRetry={() => setTick((x) => x + 1)} />
      </section>
    );
  if (!stalls) return <div aria-hidden className="skeleton h-56" />;
  if (stalls.length === 0) return null;
  const rows = Math.max(...stalls.map((s) => s.row)) + 1;
  const cols = Math.max(...stalls.map((s) => s.col)) + 1;
  const free = stalls.filter((s) => s.status === "available").length;

  const book = async () => {
    if (!picked || !biz || (picked.price > 0 && !PAYMENTS_LIVE)) return;
    setBusy(true);
    try {
      const r = await api<{ stall: Stall; order?: PaymentOrder }>(`/api/host/stalls/${picked._id}/book`, { body: { businessId: biz } });
      if (r.order) {
        const proof = await pay(r.order, { name: title, description: `Stall ${picked.label}` });
        await api(`/api/host/stalls/${picked._id}/confirm`, { body: { proof } });
      }
      toast.success(`Stall ${picked.label} is yours!`, { emoji: "🍢", description: "See you at the event.", celebrate: true });
      setPicked(null);
      setTick((x) => x + 1);
    } catch (e) {
      toast.error(e);
      setTick((x) => x + 1);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="stalls" aria-labelledby="stalls-title" className="scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id="stalls-title" className="section-title">
            Stall map
          </h2>
          <p className="section-desc">
            {free} of {stalls.length} stalls free · food trucks and stalls book here
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="Legend">
          <li className="flex items-center gap-1.5">
            <i aria-hidden className="size-3.5 rounded-sm border border-line-strong bg-surface" /> Free
          </li>
          <li className="flex items-center gap-1.5">
            <i aria-hidden className="grid size-3.5 place-items-center rounded-sm bg-ink text-white">
              <Icon name="check" size={10} strokeWidth={3} />
            </i>
            Selected
          </li>
          <li className="flex items-center gap-1.5">
            <i aria-hidden className="size-3.5 rounded-sm bg-subtle [background-image:repeating-linear-gradient(135deg,transparent_0_3px,var(--color-line-strong)_3px_4px)]" /> Booked
          </li>
        </ul>
      </div>

      <div className="panel p-3 sm:p-4">
        <div role="region" aria-label="Stall map" tabIndex={0} className="overflow-x-auto">
          <div className="mx-auto w-fit min-w-full">
            <p className="mb-2 rounded-sm bg-subtle py-1 text-center text-xs font-medium text-ink-2">Stage · entrance this side</p>
            <div className="grid gap-1 sm:gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(2.75rem, 1fr))` }}>
              {Array.from({ length: rows * cols }, (_, idx) => {
                const s = stalls.find((x) => x.row === Math.floor(idx / cols) && x.col === idx % cols);
                if (!s) return <div key={idx} />;
                const taken = s.status !== "available";
                const sel = picked?._id === s._id;
                const who = s.status === "held" ? "on hold" : `booked${s.business ? ` by ${s.business.name}` : ""}`;
                return (
                  <button
                    key={s._id}
                    type="button"
                    disabled={taken}
                    aria-pressed={taken ? undefined : sel}
                    aria-label={`Stall ${s.label}, ${s.size}, ${taken ? who : `${rupees(s.price)}, free`}`}
                    onClick={() => withLogin(() => setPicked(sel ? null : s))}
                    title={taken ? s.business?.name ?? "Booked" : `${s.label} · ${s.size} · ${rupees(s.price)}`}
                    className={`relative flex h-16 flex-col items-center justify-center gap-0.5 rounded-md border px-0.5 text-xs transition-colors sm:h-20 ${
                      taken
                        ? "cursor-not-allowed border-transparent bg-subtle text-ink-2 [background-image:repeating-linear-gradient(135deg,transparent_0_6px,rgba(23,20,15,0.05)_6px_7px)]"
                        : sel
                          ? "border-ink bg-ink text-white"
                          : "border-line-strong bg-surface text-ink hover:border-ink"
                    } ${s.size === "large" && !taken && !sel ? "border-2" : ""}`}
                  >
                    <span className={`absolute left-1.5 top-1 text-[11px] font-medium ${sel ? "text-white" : "text-ink-3"}`}>{s.label}</span>
                    {sel && <Icon name="check" size={14} strokeWidth={2.5} className="absolute right-1.5 top-1.5" />}
                    {taken ? (
                      <>
                        <span aria-hidden className="mt-2 text-xl leading-none">
                          {s.business?.emoji ?? <Icon name="lock" size={16} />}
                        </span>
                        <span className="hidden max-w-full truncate px-1 text-[11px] sm:block">{s.status === "held" ? "On hold" : s.business?.name ?? "Booked"}</span>
                      </>
                    ) : (
                      <>
                        <span className="mt-2 font-semibold tabular-nums">{rupees(s.price)}</span>
                        <span className={`hidden text-[11px] capitalize sm:block ${sel ? "text-white/80" : "text-ink-3"}`}>{s.size}</span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {picked && (
          <div className="mt-4 border-t border-line pt-4" aria-live="polite">
            <p className="font-semibold text-ink">
              Stall {picked.label} · <span className="capitalize">{picked.size}</span> · <span className="tabular-nums">{rupees(picked.price)}</span>
            </p>
            {picked.price > 0 && !PAYMENTS_LIVE ? (
              <p className="mt-1 text-sm text-ink-2">
                Paid stalls can&apos;t be booked on Nukkad yet. Talk to the organiser to hold this one; you pay them directly. Free stalls book here as usual.
              </p>
            ) : isMerchant ? (
              <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1">
                  <label htmlFor="stall-biz" className="label">
                    Your business
                  </label>
                  <select id="stall-biz" value={biz} onChange={(e) => setBiz(e.target.value)} className="input">
                    {mine.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.emoji} {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <button onClick={book} disabled={busy || !biz} className="btn-primary min-h-11 w-full sm:w-auto">
                  {busy ? "Booking…" : picked.price ? `Pay ${rupees(picked.price)} & book` : "Book free"}
                </button>
              </div>
            ) : (
              <p className="mt-1 text-sm text-ink-2">Stalls are for businesses. Log in with your business number to book one for your food truck or stall.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

export default function EventView({ initial }: { initial: EventDetail }) {
  const { user, withLogin } = useAuth();
  const [fresh, setFresh] = useState<EventDetail | null>(null);
  const d = fresh ?? initial;
  const e = d.event;
  const theme = eventTheme[e.kind] ?? { from: "#FF7A1A", to: "#FF2E63" };
  const left = Math.max(0, e.capacity - e.rsvpCount);
  // read once per mount: a past event takes no RSVPs or stall bookings (the API refuses them too)
  const [now] = useState(() => Date.now());
  const ended = new Date(e.endsAt ?? e.startsAt).getTime() <= now;
  const when = `${whenIST(e.startsAt)}${e.endsAt ? ` – ${timeIST(e.endsAt)}` : ""}`;

  useEffect(() => {
    if (!user) return;
    api<EventDetail>(`/api/host/events/${initial.event.slug}`).then(setFresh).catch(() => {});
  }, [user, initial.event.slug]);

  const rsvp = () =>
    withLogin(async () => {
      try {
        const r = await api<{ going: boolean }>(`/api/events/${e.slug}/rsvp`, { method: "POST" });
        setFresh({ ...d, going: r.going, event: { ...e, rsvpCount: e.rsvpCount + (r.going ? 1 : -1) } });
        if (r.going) toast.success("You're in!", { emoji: e.emoji ?? "🎉", description: `${e.title} · we'll remind you before it starts.` });
        else toast.info("RSVP removed", { description: e.title });
      } catch (x) {
        toast.error(x);
      }
    }, "rsvp");

  const rsvpButton = (cls: string) =>
    ended ? (
      <span className={`inline-flex min-h-11 items-center rounded-md bg-subtle px-4 text-sm font-medium text-ink-2 ${cls}`}>This event has ended</span>
    ) : d.going ? (
      <button type="button" onClick={rsvp} className={`btn-secondary ${cls}`}>
        <Icon name="check" size={16} className="text-success" /> You&apos;re going
        <span className="font-normal text-ink-3">· Cancel</span>
      </button>
    ) : (
      <button type="button" onClick={rsvp} className={`btn-primary ${cls}`}>
        I&apos;m in
      </button>
    );

  return (
    <main className="page pb-[calc(10rem+env(safe-area-inset-bottom))] md:pb-16">
      <nav aria-label="Breadcrumb" className="mb-3">
        <Link href="/pulse" className="inline-flex min-h-8 items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink">
          <Icon name="chevronLeft" size={16} /> What&apos;s on
        </Link>
      </nav>

      <section aria-labelledby="ev-title" className="border-b border-line pb-6">
        <div className="flex gap-4">
          <span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-lg text-3xl sm:size-16" style={{ background: `${theme.from}1f` }}>
            {e.emoji}
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2">
              <span className="badge">{kindLabel[e.kind] ?? e.kind}</span>
              {e.organizer && <span className="text-sm text-ink-3">by {e.organizer}</span>}
            </p>
            <h1 id="ev-title" className="page-title mt-1.5">
              {e.title}
            </h1>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Meta icon="calendar">{when}</Meta>
          {(e.venue || e.area) && <Meta icon="pin">{[e.venue, e.area && e.area !== e.venue ? e.area : null].filter(Boolean).join(", ")}</Meta>}
          <Meta icon="users">{e.rsvpCount.toLocaleString("en-IN")} going</Meta>
        </div>

        {/* phones: price and spots as one strip (the aside panel takes over from md up) */}
        <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-surface md:hidden">
          <div className="px-3 py-2.5">
            <dt className="text-xs text-ink-3">Entry</dt>
            <dd className="font-semibold tabular-nums text-ink">{e.price ? rupees(e.price) : "Free"}</dd>
          </div>
          <div className="px-3 py-2.5">
            <dt className="text-xs text-ink-3">Going</dt>
            <dd className="font-semibold tabular-nums text-ink">{e.rsvpCount.toLocaleString("en-IN")}</dd>
          </div>
          <div className="px-3 py-2.5">
            <dt className="text-xs text-ink-3">Spots left</dt>
            <dd className="font-semibold tabular-nums text-ink">{left.toLocaleString("en-IN")}</dd>
          </div>
        </dl>
      </section>

      <div className="mt-6 grid gap-10 md:grid-cols-[minmax(0,1fr)_18rem] lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <div className="min-w-0 space-y-10">
          <section aria-labelledby="ev-about">
            <h2 id="ev-about" className="section-title mb-2">
              About
            </h2>
            <p className="max-w-prose leading-relaxed text-ink-2">{e.description || "The organiser hasn't added details yet."}</p>
            {e.location && (
              <a href={mapsLink(e.location.coordinates)} target="_blank" rel="noreferrer" className="link mt-3 inline-flex items-center gap-1.5 text-sm md:hidden">
                <Icon name="navigation" size={15} /> Directions
              </a>
            )}
          </section>
          {!ended && <StallMap slug={e.slug} title={e.title} />}
        </div>

        <aside className="space-y-8 md:sticky md:top-20 md:self-start" aria-label="Event details">
          <div className="panel hidden p-5 md:block">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-ink-3">When</dt>
                <dd className="font-medium text-ink">{when}</dd>
              </div>
              {(e.venue || e.area) && (
                <div>
                  <dt className="text-ink-3">Where</dt>
                  <dd className="font-medium text-ink">{e.venue}</dd>
                  {e.area && e.area !== e.venue && <dd className="text-ink-2">{e.area}</dd>}
                </div>
              )}
            </dl>
            <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
              <p className="stat-value">{e.price ? rupees(e.price) : "Free"}</p>
              <p className="pb-1 text-right text-sm text-ink-2">
                <span className="tabular-nums">{e.rsvpCount.toLocaleString("en-IN")}</span> going · <span className="tabular-nums">{left.toLocaleString("en-IN")}</span> spots left
              </p>
            </div>
            <div className="mt-4 space-y-2">
              {rsvpButton("btn-lg w-full")}
              {e.location && (
                <a href={mapsLink(e.location.coordinates)} target="_blank" rel="noreferrer" className="btn-secondary w-full">
                  <Icon name="navigation" size={16} /> Directions
                </a>
              )}
            </div>
          </div>

          {d.stalls && !ended && (
            <a href="#stalls" className="group hidden items-center md:flex gap-3 rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:bg-subtle">
              <span className="grid size-9 shrink-0 place-items-center rounded-md bg-subtle text-ink-2">
                <Icon name="truck" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-ink-3">Own a food truck?</span>
                <span className="block font-semibold text-ink">
                  {d.stalls.available} stalls left from {rupees(d.stalls.minPrice)}
                </span>
              </span>
              <Icon name="chevronRight" size={16} className="text-ink-3" />
            </a>
          )}

          <section aria-labelledby="ev-share">
            <h2 id="ev-share" className="section-title mb-2">
              Share
            </h2>
            <ShareButtons what="event" path={`/events/${e.slug}`} text={`${e.title}, ${whenIST(e.startsAt)}${e.venue ? ` at ${e.venue}` : ""}. Coming? Say "I'm in" on Nukkad:`} />
          </section>
        </aside>
      </div>

      {/* phones: RSVP always within reach, above the tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-md md:hidden">
        <div className="mx-auto flex max-w-2xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-semibold tabular-nums text-ink">{e.price ? rupees(e.price) : "Free entry"}</p>
            <p className="truncate text-xs text-ink-3">{whenIST(e.startsAt)}</p>
          </div>
          {rsvpButton("shrink-0")}
        </div>
      </div>
    </main>
  );
}
