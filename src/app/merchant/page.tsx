"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/Auth";
import Link from "next/link";
import { api, assetUrl, ApiError, isLive, type Business, type Deal } from "@/lib/api";
import { kindLabel, untilIST, whenIST } from "@/lib/format";
import { toast } from "@/components/ui/Toast";
import { ShareButtons } from "@/components/ui/Share";
import { Icon, WhatsAppIcon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, ErrorState, PageHeader, SectionHeader, Stars } from "@/components/ui/Primitives";

type CampaignRow = {
  _id: string;
  status: string;
  budget: number;
  business: { name: string; emoji: string };
  creator: { handle: string; followers: number; emoji: string };
  deal?: { claimedCount: number; redeemedCount: number };
};

/** Downscale on the phone before upload: max 1600px, JPEG ~0.82. */
async function toDataUrl(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.82);
}

type Stats = { followers: number; notify: number; claimed: number; redeemed: number; conversion: number; deals: Deal[]; recent: { _id: string; code: string; redeemedAt: string; deal: { title: string } }[] };

// Common parking spots; "Use GPS" uses the phone's location instead.
const SPOTS: { label: string; c: [number, number] }[] = [
  { label: "Civil Lines market gate", c: [79.4205, 28.3592] },
  { label: "Rajendra Nagar main road", c: [79.4418, 28.3745] },
  { label: "DD Puram chauraha", c: [79.4302, 28.3702] },
  { label: "Pilibhit Bypass", c: [79.4561, 28.3856] },
  { label: "Model Town", c: [79.4395, 28.3801] },
  { label: "Gandhi Udyan gate", c: [79.4262, 28.3626] },
];

const GPS = "__gps"; // "Somewhere else": the phone's location, with a spot name the merchant types

/** The last place this business went live, so the next time is one tap. Kept on this phone only. */
type LastLive = { spot: string; c: [number, number]; hours: number };
const lastKey = (id: string) => `nukkad.lastLive.${id}`;
function readLast(id: string): LastLive | null {
  try {
    const v = JSON.parse(localStorage.getItem(lastKey(id)) ?? "null") as LastLive | null;
    return v && typeof v.spot === "string" && Array.isArray(v.c) && v.c.length === 2 ? v : null;
  } catch {
    return null;
  }
}
function saveLast(id: string, v: LastLive) {
  try {
    localStorage.setItem(lastKey(id), JSON.stringify(v));
  } catch {}
}

/** One read of the phone's location, as [lng, lat]. */
const here = () =>
  new Promise<[number, number]>((resolve, reject) =>
    navigator.geolocation
      ? navigator.geolocation.getCurrentPosition((p) => resolve([p.coords.longitude, p.coords.latitude]), reject, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 })
      : reject(new Error("no geolocation"))
  );

const isPublic = (b: Business) => !b.status || b.status === "live";

/* ───────── listing status & details ───────── */

/** Calm inline alert while a listing waits for approval or was sent back. */
function StatusAlert({ biz }: { biz: Business }) {
  if (biz.status === "pending")
    return (
      <div role="status" className="flex gap-3 rounded-lg border border-warning/25 bg-warning-soft px-4 py-3">
        <Icon name="clock" size={18} className="mt-0.5 text-warning" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-ink">Waiting for approval</p>
          <p className="mt-0.5 text-ink-2">We check every new listing, usually within a day. You&apos;ll get a notification when it&apos;s live. Meanwhile, add a cover photo.</p>
        </div>
      </div>
    );
  if (biz.status === "rejected")
    return (
      <div role="alert" className="flex gap-3 rounded-lg border border-danger/20 bg-danger-soft px-4 py-3">
        <Icon name="edit" size={18} className="mt-0.5 text-danger" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-ink">Needs a change before it goes live</p>
          {biz.reviewNote && (
            <p className="mt-0.5 text-ink">
              <span className="font-semibold">From Nukkad:</span> {biz.reviewNote}
            </p>
          )}
          <p className="mt-0.5 text-ink-2">Fix the details below and save. It goes back into the queue automatically.</p>
        </div>
      </div>
    );
  return null;
}

/** Edit the listing's public details. Always open when the listing was sent back. */
function ListingDetails({ biz, onSaved, forceOpen = false }: { biz: Business; onSaved: () => Promise<void>; forceOpen?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const rejected = biz.status === "rejected";
  const open = editing || forceOpen;
  const fields = [
    ["name", "Name", biz.name],
    ["area", "Area", biz.area],
    ["address", "Address", biz.address],
    ["phone", "Phone", biz.phone],
    ["hours", "Hours", biz.hours],
    ["tagline", "One line about you", biz.tagline],
  ] as const;
  const form = (
    <form
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const body = Object.fromEntries(["name", "area", "address", "phone", "hours", "tagline", "description"].map((k) => [k, String(f.get(k) ?? "").trim()]));
        setBusy(true);
        try {
          await api(`/api/merchant/businesses/${biz._id}`, { method: "PATCH", body });
          await onSaved();
          setEditing(false);
          toast.success(rejected ? "Sent for approval again" : "Saved", { emoji: "✅" });
        } catch (x) {
          toast.error(x);
        } finally {
          setBusy(false);
        }
      }}
    >
      {fields.map(([k, label, v]) => (
        <div key={k} className={forceOpen ? "" : "sm:col-span-2"}>
          <label htmlFor={`biz-${k}`} className="label">{label}</label>
          <input id={`biz-${k}`} name={k} defaultValue={v ?? ""} required={k === "name" || k === "area"} className="input" />
        </div>
      ))}
      <div className="sm:col-span-2">
        <label htmlFor="biz-description" className="label">More details</label>
        <textarea id="biz-description" name="description" defaultValue={biz.description ?? ""} rows={3} maxLength={600} className="input" />
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <button disabled={busy} className="btn-primary w-full sm:w-auto">{busy ? "Saving…" : rejected ? "Save and send again" : "Save"}</button>
        {!forceOpen && (
          <button type="button" onClick={() => setEditing(false)} className="btn-ghost w-full sm:w-auto">Cancel</button>
        )}
      </div>
    </form>
  );
  if (forceOpen)
    return (
      <section aria-labelledby="details-h" className="panel p-4 sm:p-5">
        <h2 id="details-h" className="section-title mb-4">Listing details</h2>
        {form}
      </section>
    );
  return (
    <section aria-labelledby="details-h">
      <div className="flex items-center justify-between gap-3">
        <h2 id="details-h" className="section-title">Listing details</h2>
        {!open && (
          <button onClick={() => setEditing(true)} aria-expanded={open} className="btn-ghost btn-sm -mr-2">
            <Icon name="edit" size={15} /> Edit listing details
          </button>
        )}
      </div>
      {open ? (
        <div className="mt-3">{form}</div>
      ) : (
        <dl className="mt-2 divide-y divide-line text-sm">
          {fields
            .filter(([, , v]) => v)
            .map(([k, label, v]) => (
              <div key={k} className="flex gap-3 py-2">
                <dt className="w-24 shrink-0 text-ink-3">{label}</dt>
                <dd className="min-w-0 break-words text-ink">{v}</dd>
              </div>
            ))}
        </dl>
      )}
    </section>
  );
}

/** Public page link + WhatsApp share. */
function YourPage({ biz }: { biz: Business }) {
  const share = `${typeof window === "undefined" ? "" : window.location.origin}/b/${biz.slug}`;
  return (
    <section aria-labelledby="page-h">
      <h2 id="page-h" className="section-title">Your page</h2>
      <Link href={`/b/${biz.slug}`} className="link mt-1 inline-flex max-w-full items-center gap-1 break-all text-sm">
        /b/{biz.slug}
        <Icon name="arrowRight" size={14} />
      </Link>
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`Find ${biz.name} on Nukkad: deals, timings and directions ${share}`)}`}
        target="_blank"
        rel="noreferrer"
        className="btn-secondary mt-3 w-full"
      >
        <WhatsAppIcon size={16} className="text-[#128C4A]" /> Share on WhatsApp
      </a>
    </section>
  );
}

/* ───────── reviews ───────── */

type ReviewRow = { _id: string; rating: number; text?: string; visit: string; createdAt: string; user?: { name?: string }; reply?: { text?: string } };

/** Verified reviews, with a reply box for each. */
function Reviews({ biz }: { biz: Business }) {
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const [rating, setRating] = useState(biz.rating);
  const load = useCallback(
    () =>
      api<{ items: ReviewRow[]; rating: Business["rating"] }>(`/api/merchant/businesses/${biz._id}/reviews`)
        .then((r) => {
          setRows(r.items);
          setRating(r.rating);
        })
        .catch(() => setRows([])),
    [biz._id]
  );
  useEffect(() => {
    load();
  }, [load]);
  return (
    <section aria-labelledby="reviews-h">
      <SectionHeader
        id="reviews-h"
        title="Reviews"
        description="Only customers who redeemed a coupon or played a booking here can review."
        action={
          rating.count ? (
            <span className="flex items-center gap-2 text-sm text-ink-2">
              <Stars value={rating.avg} />
              <span className="tabular-nums">
                {rating.avg.toFixed(1)} <span className="text-ink-3">({rating.count})</span>
              </span>
            </span>
          ) : null
        }
      />
      {rows === null ? (
        <div className="space-y-3" aria-hidden>
          {[0, 1].map((i) => (
            <div key={i} className="space-y-2 border-b border-line py-3">
              <div className="skeleton h-4 w-40" />
              <div className="skeleton h-4 w-full max-w-md" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon="star" title="No reviews yet" body="Reviews appear here after customers redeem a coupon or play at your place." />
      ) : (
        <ul className="border-t border-line">
          {rows.map((r) => (
            <li key={r._id} className="border-b border-line py-4 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Stars value={r.rating} size={13} />
                <span className="font-semibold text-ink">{r.user?.name?.split(" ")[0] ?? "A local"}</span>
                <span className="text-ink-3">{whenIST(r.createdAt)}</span>
              </div>
              {r.text && <p className="mt-1.5 text-ink-2">{r.text}</p>}
              {r.reply?.text ? (
                <p className="mt-3 border-l-2 border-line-strong pl-3 text-ink-2">
                  <span className="font-semibold text-ink">You replied:</span> {r.reply.text}
                </p>
              ) : (
                <form
                  className="mt-3 flex gap-2"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const text = String(new FormData(e.currentTarget).get("reply") ?? "").trim();
                    if (text.length < 2) return;
                    try {
                      await api(`/api/merchant/reviews/${r._id}/reply`, { body: { text } });
                      toast.success("Reply posted", { emoji: "💬" });
                      load();
                    } catch (x) {
                      toast.error(x);
                    }
                  }}
                >
                  <input name="reply" maxLength={300} placeholder="Say thanks or answer…" aria-label={`Reply to ${r.user?.name ?? "review"}`} className="input min-h-10 flex-1" />
                  <button className="btn-secondary">Reply</button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ───────── page ───────── */

function StatCell({ value, label }: { value: number | string; label: string }) {
  return (
    <div className="bg-surface px-4 py-3.5 sm:px-5">
      <p className="stat-value">{value}</p>
      <p className="stat-label">{label}</p>
    </div>
  );
}

function CenteredGate({ title, body, children }: { title: string; body: string; children?: React.ReactNode }) {
  return (
    <main className="page-narrow">
      <div className="mx-auto flex max-w-sm flex-col items-center pt-8 text-center">
        <span className="grid size-12 place-items-center rounded-lg bg-subtle text-ink-2">
          <Icon name="store" size={22} />
        </span>
        <h1 className="page-title mt-4">{title}</h1>
        <p className="page-desc">{body}</p>
        {children && <div className="mt-6 w-full sm:w-auto">{children}</div>}
      </div>
    </main>
  );
}

export default function Merchant() {
  const { user, ready, withLogin } = useAuth();
  const [items, setItems] = useState<Business[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loadErr, setLoadErr] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [code, setCode] = useState("");
  const [redeem, setRedeem] = useState<{ ok: boolean; msg: string; code: string } | null>(null);
  const [redeeming, setRedeeming] = useState(false);
  const [spot, setSpot] = useState(SPOTS[0].label);
  const [customSpot, setCustomSpot] = useState("");
  const [hours, setHours] = useState(4);
  const [going, setGoing] = useState(false);
  const [, setLastTick] = useState(0); // re-read the remembered spot after saving it
  const [deal, setDeal] = useState({ title: "", description: "", limit: 100, days: 7 });
  const [publishing, setPublishing] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [uploading, setUploading] = useState(false);
  const codeRef = useRef<HTMLInputElement>(null);

  const biz = items.find((b) => b._id === sel);
  const allowed = user?.role === "merchant" || user?.role === "admin";

  const loadAll = useCallback(async () => {
    const r = await api<{ items: Business[] }>("/api/merchant/businesses");
    setItems(r.items);
    setSel((s) => s ?? r.items[0]?._id ?? null);
  }, []);

  const loadStats = useCallback(async (id: string) => setStats(await api<Stats>(`/api/merchant/businesses/${id}/stats`)), []);

  const fetchBusinesses = useCallback(
    () =>
      api<{ items: Business[] }>("/api/merchant/businesses")
        .then((r) => {
          setItems(r.items);
          setSel((s) => s ?? r.items[0]?._id ?? null);
          setLoadErr(false);
        })
        .catch(() => setLoadErr(true))
        .finally(() => setLoaded(true)),
    []
  );

  useEffect(() => {
    if (!allowed) return;
    fetchBusinesses();
  }, [allowed, fetchBusinesses]);
  useEffect(() => {
    if (!allowed) return;
    api<{ items: CampaignRow[] }>("/api/merchant-campaigns").then((r) => setCampaigns(r.items)).catch(() => {});
  }, [allowed]);
  useEffect(() => {
    if (!sel || !allowed) return;
    api<Stats>(`/api/merchant/businesses/${sel}/stats`).then(setStats).catch(() => {});
  }, [sel, allowed]);

  /** The spot name and the map pin always travel together: a listed spot uses its own pin, and GPS is only used with a name typed for it. */
  const goLive = async (at: LastLive) => {
    if (!biz) return;
    setGoing(true);
    try {
      await api(`/api/merchant/businesses/${biz._id}/live`, { body: { lng: at.c[0], lat: at.c[1], spot: at.spot, hours: at.hours } });
      saveLast(biz._id, at);
      setLastTick((x) => x + 1);
      await loadAll();
      toast.success("You're live!", { emoji: "📍", description: `Followers got a ping: ${at.spot}.` });
    } catch (x) {
      toast.error(x);
    } finally {
      setGoing(false);
    }
  };

  const goLiveFromForm = async () => {
    if (spot !== GPS) {
      const listed = SPOTS.find((s) => s.label === spot);
      if (listed) await goLive({ spot: listed.label, c: listed.c, hours });
      return;
    }
    const name = customSpot.trim();
    if (name.length < 2) return toast.error("Name this spot", { description: "e.g. Outside City Mall, so followers can find you." });
    setGoing(true);
    let c: [number, number];
    try {
      c = await here();
    } catch {
      setGoing(false);
      return toast.error("Couldn't get your location", { description: "Allow location for this site, or pick a spot from the list." });
    }
    await goLive({ spot: name.slice(0, 80), c, hours });
  };

  if (ready && !user)
    return (
      <CenteredGate title="Business dashboard" body="Log in with your business number to redeem coupons, post deals and see who walked in.">
        <button onClick={() => withLogin()} className="btn-primary btn-lg w-full sm:w-auto">Log in</button>
      </CenteredGate>
    );
  if (ready && user && !allowed)
    return (
      <CenteredGate title="No business yet" body="This number isn't linked to a business. Listing one is free and takes two minutes.">
        <Link href="/list" className="btn-primary btn-lg w-full sm:w-auto">List your business</Link>
      </CenteredGate>
    );

  const hasVenue = items.some((b) => b.kind === "sports_venue");
  const isTruck = biz && isPublic(biz) && (biz.kind === "food_truck" || biz.kind === "street_stall");
  const comingSoon = biz?.opening.status === "coming_soon";
  // read on every render (this part only renders in the browser), so it updates right after going live
  const lastLive = biz && isTruck ? readLast(biz._id) : null;

  // ── loading / error / no business ──
  if (!ready || !loaded || items.length === 0)
    return (
      <main className="page">
        <PageHeader eyebrow="Business dashboard" title={loaded && !loadErr ? "No business on this account" : <><span className="sr-only">Loading…</span><span aria-hidden className="skeleton inline-block h-8 w-56 align-middle" /></>} />
        <div className="mt-6">
          {loadErr ? (
            <ErrorState message="Couldn't load your businesses." onRetry={fetchBusinesses} />
          ) : loaded ? (
            <EmptyState icon="store" title="Nothing listed yet" body="List your food truck, café, shop or turf for free. It goes live after a quick check." action={<Link href="/list" className="btn-primary">List your business</Link>} />
          ) : (
            <div aria-hidden className="space-y-6">
              <div className="skeleton h-40 w-full rounded-lg" />
              <div className="skeleton h-20 w-full rounded-lg" />
              <div className="skeleton h-56 w-full rounded-lg" />
            </div>
          )}
        </div>
      </main>
    );

  return (
    <main className="page">
      {/* Same look as PageHeader, but the actions only move beside the title on wide screens (the business name needs the room) */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="eyebrow mb-1">Business dashboard</p>
          <h1 className="page-title">
            {biz ? (
              <span className="flex items-center gap-3">
                <BizAvatar b={biz} size={40} />
                <span className="min-w-0 break-words">{biz.name}</span>
              </span>
            ) : (
              "…"
            )}
          </h1>
          {biz && (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink-2">
              <span>{kindLabel[biz.kind]}</span>
              <span aria-hidden className="text-ink-3">·</span>
              <span>{biz.area}</span>
              {biz.status === "pending" ? (
                <span className="badge-warning">In review</span>
              ) : biz.status === "rejected" ? (
                <span className="badge-danger">Sent back</span>
              ) : isLive(biz) ? (
                <span className="badge-success"><span className="live-dot" /> Live now</span>
              ) : null}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
          {items.length > 1 && (
            <select aria-label="Choose business" value={sel ?? ""} onChange={(e) => setSel(e.target.value)} className="input min-h-10 w-full py-1.5 text-sm sm:w-auto sm:max-w-[16rem]">
              {items.map((b) => (
                <option key={b._id} value={b._id}>{b.name}</option>
              ))}
            </select>
          )}
          {hasVenue && (
            <Link href="/merchant/venue" className="btn-secondary">
              <Icon name="calendar" size={16} /> Venue calendar
            </Link>
          )}
          <Link href="/list" className="btn-secondary">
            <Icon name="plus" size={16} /> Add a business
          </Link>
        </div>
      </header>

      {biz && (biz.status === "pending" || biz.status === "rejected") && (
        <div className="mt-6 space-y-6">
          <StatusAlert biz={biz} />
          {biz.status === "rejected" && <ListingDetails key={biz._id} biz={biz} onSaved={loadAll} forceOpen />}
        </div>
      )}

      {/* ── counter: redeem + live location / recent ── */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start">
        <section aria-labelledby="redeem-h" className="panel p-4 sm:p-5">
          <h2 id="redeem-h" className="section-title">Redeem a coupon</h2>
          <p className="section-desc">Type the 6-letter code from the customer&apos;s phone.</p>
          <form
            className="mt-4 flex gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              if (code.length !== 6 || redeeming) return;
              setRedeeming(true);
              try {
                const r = await api<{ deal: { title: string } }>("/api/merchant/redeem", { body: { code } });
                setRedeem({ ok: true, msg: r.deal.title, code });
                setCode("");
                if (sel) loadStats(sel);
              } catch (x) {
                setRedeem({ ok: false, msg: (x as ApiError).message, code });
              } finally {
                setRedeeming(false);
                codeRef.current?.focus();
              }
            }}
          >
            <label htmlFor="coupon-code" className="sr-only">Coupon code</label>
            <input
              ref={codeRef}
              id="coupon-code"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/\s/g, "").slice(0, 6))}
              placeholder="ABC123"
              autoComplete="off"
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              className="input min-h-14 flex-1 text-center font-mono text-2xl font-semibold uppercase tracking-[0.3em] placeholder:font-normal placeholder:tracking-[0.3em]"
            />
            <button disabled={code.length !== 6 || redeeming} className="btn-primary btn-lg min-h-14 px-6">
              Redeem
            </button>
          </form>
          <div aria-live="polite">
            <AnimatePresence mode="wait">
              {redeem && (
                <motion.div
                  key={redeem.code + redeem.msg}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className={`mt-4 flex gap-3 rounded-md border p-4 ${redeem.ok ? "border-success/25 bg-success-soft" : "border-danger/20 bg-danger-soft"}`}
                >
                  <span className={`grid size-8 shrink-0 place-items-center rounded-full text-white ${redeem.ok ? "bg-success" : "bg-danger"}`}>
                    <Icon name={redeem.ok ? "check" : "x"} size={18} strokeWidth={2.25} />
                  </span>
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold ${redeem.ok ? "text-success" : "text-danger"}`}>
                      {redeem.ok ? "Valid. Give the customer:" : "Can't redeem"} <span className="font-mono font-normal text-ink-3">{redeem.code}</span>
                    </p>
                    <p className={`mt-0.5 break-words ${redeem.ok ? "text-lg font-semibold text-ink" : "text-ink"}`}>{redeem.msg}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        <div className="space-y-6">
          {/* live location */}
          {biz && isTruck && (
            <section aria-labelledby="live-h" className="panel p-4 sm:p-5">
              <h2 id="live-h" className="section-title">Where are you parked?</h2>
              {isLive(biz) ? (
                <div className="mt-3">
                  <p className="flex items-center gap-2 font-semibold text-ink">
                    <span className="live-dot" /> Live at {biz.live?.spot}
                  </p>
                  <p className="mt-0.5 text-sm text-ink-3">{biz.live?.until && `Showing on the map ${untilIST(biz.live.until)}`}</p>
                  <div className="mt-4 rounded-md bg-subtle p-3">
                    <p className="mb-2 text-sm font-medium text-ink">Tell your customers where you are</p>
                    <ShareButtons
                      what="live"
                      path={`/b/${biz.slug}`}
                      text={`📍 ${biz.name} is open at ${biz.live?.spot}${biz.live?.until ? ` ${untilIST(biz.live.until)}` : ""}. Come by! Deals and directions on Nukkad:`}
                    />
                    <p className="hint">Post it to your WhatsApp Status too: tap Share, then pick WhatsApp &gt; My status.</p>
                  </div>
                  <button
                    onClick={async () => {
                      try {
                        await api(`/api/merchant/businesses/${biz._id}/live`, { method: "DELETE" });
                        await loadAll();
                        toast.info("Closed for today", { emoji: "🌙" });
                      } catch (x) {
                        toast.error(x);
                      }
                    }}
                    className="btn-secondary mt-4 w-full sm:w-auto"
                  >
                    Close for today
                  </button>
                </div>
              ) : (
                <div className="mt-3 space-y-4">
                  {lastLive && (
                    <div className="space-y-2 border-b border-line pb-4">
                      <button type="button" disabled={going} onClick={() => goLive(lastLive)} className="btn-primary btn-lg w-full">
                        <Icon name="truck" size={18} />
                        {going ? "Going live…" : "Go live again"}
                      </button>
                      <p className="text-center text-sm text-ink-2">
                        At <span className="font-semibold text-ink">{lastLive.spot}</span> for {lastLive.hours} hours, same as last time
                      </p>
                      <p className="pt-2 text-xs font-medium text-ink-3">Somewhere else today?</p>
                    </div>
                  )}
                  <div>
                    <label htmlFor="live-spot" className="label">Spot</label>
                    <select id="live-spot" value={spot} onChange={(e) => setSpot(e.target.value)} className="input">
                      {SPOTS.map((s) => (
                        <option key={s.label} value={s.label}>{s.label}</option>
                      ))}
                      <option value={GPS}>Somewhere else (use my location)</option>
                    </select>
                  </div>
                  {spot === GPS && (
                    <div>
                      <label htmlFor="live-custom" className="label">Name this spot</label>
                      <input id="live-custom" value={customSpot} onChange={(e) => setCustomSpot(e.target.value)} maxLength={80} placeholder="e.g. Outside City Mall" className="input" />
                      <p className="hint">Followers see this name. The map pin comes from your phone&apos;s location.</p>
                    </div>
                  )}
                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="live-hours" className="label">Serving for</label>
                      <span className="text-sm font-semibold tabular-nums text-ink">{hours} hours</span>
                    </div>
                    <input id="live-hours" type="range" min={1} max={10} value={hours} onChange={(e) => setHours(Number(e.target.value))} className="h-10 w-full accent-ink" />
                  </div>
                  <button type="button" disabled={going} onClick={goLiveFromForm} className={`${lastLive ? "btn-secondary" : "btn-primary"} w-full`}>
                    <Icon name={spot === GPS ? "navigation" : "truck"} size={16} />
                    {going ? "Going live…" : spot === GPS ? "Go live at my location" : "Go live here"}
                  </button>
                </div>
              )}
            </section>
          )}

          {/* recent redemptions */}
          <section aria-labelledby="recent-h">
            <h2 id="recent-h" className="section-title">Recent redemptions</h2>
            {stats === null ? (
              <div aria-hidden className="mt-2 space-y-2">
                {[0, 1, 2].map((i) => (
                  <div key={i} className="skeleton h-5 w-full" />
                ))}
              </div>
            ) : stats.recent.length === 0 ? (
              <p className="mt-1 text-sm text-ink-3">No coupons redeemed yet. They show up here as customers walk in.</p>
            ) : (
              <ul className="mt-1">
                {stats.recent.slice(0, 5).map((r) => (
                  <li key={r._id} className="row text-sm">
                    <span className="min-w-0 flex-1 truncate text-ink">{r.deal.title}</span>
                    <span className="shrink-0 font-mono text-xs text-ink-3">{r.code}</span>
                    <span className="shrink-0 text-ink-3">{whenIST(r.redeemedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* ── stats strip ── */}
      <section aria-label="This business at a glance" className="mt-8">
        {stats ? (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line sm:grid-cols-4">
            <StatCell value={stats.redeemed} label="Customers walked in" />
            <StatCell value={stats.claimed} label="Coupons claimed" />
            <StatCell value={`${stats.conversion}%`} label="Claim → visit" />
            <StatCell value={comingSoon ? stats.notify : stats.followers} label={comingSoon ? "Waiting for opening" : "Followers"} />
          </div>
        ) : (
          <div aria-hidden className="skeleton h-[4.75rem] w-full rounded-lg" />
        )}
      </section>

      {/* ── deals & reviews | page, photo, details, campaigns ── */}
      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <div className="space-y-10">
          {biz && isPublic(biz) ? (
            <>
              <section aria-labelledby="deals-h">
                <SectionHeader id="deals-h" title="Deals" description="Customers claim a QR coupon and show it here. Followers get a ping for every new deal." />
                <form
                  className="panel grid gap-4 p-4 sm:grid-cols-6 sm:p-5"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setPublishing(true);
                    try {
                      await api(`/api/merchant/businesses/${biz._id}/deals`, { body: { ...deal, description: deal.description || undefined } });
                      setDeal({ title: "", description: "", limit: 100, days: 7 });
                      loadStats(biz._id);
                      toast.success("Deal is live", { emoji: "🎟️", description: "It's in the city feed and followers were notified." });
                    } catch (x) {
                      toast.error(x);
                    } finally {
                      setPublishing(false);
                    }
                  }}
                >
                  <div className="sm:col-span-6">
                    <label htmlFor="deal-title" className="label">New deal</label>
                    <input id="deal-title" required value={deal.title} onChange={(e) => setDeal({ ...deal, title: e.target.value })} placeholder="e.g. Free chai with any roll" className="input" />
                  </div>
                  <div className="sm:col-span-6">
                    <label htmlFor="deal-desc" className="label">Details <span className="font-normal text-ink-3">(optional)</span></label>
                    <input id="deal-desc" value={deal.description} onChange={(e) => setDeal({ ...deal, description: e.target.value })} placeholder="e.g. Not valid on Sundays" className="input" />
                  </div>
                  <div className="grid grid-cols-2 gap-4 sm:col-span-4">
                    <div>
                      <label htmlFor="deal-limit" className="label">Coupons</label>
                      <input id="deal-limit" type="number" inputMode="numeric" min={1} value={deal.limit} onChange={(e) => setDeal({ ...deal, limit: Number(e.target.value) })} className="input tabular-nums" />
                    </div>
                    <div>
                      <label htmlFor="deal-days" className="label">Runs for (days)</label>
                      <input id="deal-days" type="number" inputMode="numeric" min={1} max={90} value={deal.days} onChange={(e) => setDeal({ ...deal, days: Number(e.target.value) })} className="input tabular-nums" />
                    </div>
                  </div>
                  <div className="flex items-end sm:col-span-2">
                    <button disabled={publishing} className="btn-primary min-h-11 w-full">{publishing ? "Publishing…" : "Publish"}</button>
                  </div>
                </form>

                {stats === null ? (
                  <div aria-hidden className="mt-4 space-y-2">
                    {[0, 1].map((i) => (
                      <div key={i} className="skeleton h-12 w-full" />
                    ))}
                  </div>
                ) : stats.deals.length === 0 ? (
                  <p className="mt-4 text-sm text-ink-3">No deals running. Your first deal shows up in the city feed right away.</p>
                ) : (
                  <div className="mt-4">
                    <div className="hidden grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_4.5rem] gap-4 border-b border-line pb-2 text-xs font-medium text-ink-3 sm:grid">
                      <span>Deal</span>
                      <span className="text-right">Used</span>
                      <span className="text-right">Claimed</span>
                      <span className="text-right">Limit</span>
                    </div>
                    <ul>
                      {stats.deals.map((d) => (
                        <li key={d._id} className="grid grid-cols-3 gap-x-4 gap-y-1 border-b border-line py-3 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_4.5rem] sm:items-center">
                          <div className="col-span-3 min-w-0 sm:col-span-1">
                            <p className="break-words font-medium text-ink">{d.title}</p>
                            {d.endsAt && <p className="text-xs text-ink-3">Ends {whenIST(d.endsAt)}</p>}
                          </div>
                          <p className="text-sm tabular-nums sm:text-right">
                            <span className="font-semibold text-ink">{d.redeemedCount}</span>
                            <span className="text-ink-3 sm:hidden"> used</span>
                          </p>
                          <p className="text-sm tabular-nums sm:text-right">
                            <span className="font-semibold text-ink">{d.claimedCount}</span>
                            <span className="text-ink-3 sm:hidden"> claimed</span>
                          </p>
                          <p className="text-sm tabular-nums sm:text-right">
                            <span className="text-ink-2">{d.limit}</span>
                            <span className="text-ink-3 sm:hidden"> limit</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>

              <Reviews key={biz._id} biz={biz} />
            </>
          ) : (
            <EmptyState icon="lock" title="Deals and reviews open once you're live" body="As soon as Nukkad approves your listing you can post deals, redeem coupons and reply to reviews." />
          )}
        </div>

        <aside className="space-y-8 lg:border-l lg:border-line lg:pl-8">
          {biz && isPublic(biz) && <YourPage biz={biz} />}

          {/* cover photo */}
          {biz && (
            <section aria-labelledby="photo-h">
              <h2 id="photo-h" className="section-title">Cover photo</h2>
              <p className="section-desc">Shown on your page and in the city feed.</p>
              <div className="mt-3 aspect-[16/9] w-full overflow-hidden rounded-lg border border-line" style={biz.photo ? undefined : { background: `${biz.theme.from}1f` }}>
                {biz.photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={assetUrl(biz.photo)} alt={`Cover photo of ${biz.name}`} className="h-full w-full object-cover" />
                ) : (
                  <span aria-hidden className="grid h-full place-items-center text-5xl">{biz.emoji}</span>
                )}
              </div>
              <label className={`btn-secondary mt-3 w-full cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent ${uploading ? "pointer-events-none opacity-60" : ""}`}>
                <Icon name="camera" size={16} />
                {uploading ? "Uploading…" : biz.photo ? "Change photo" : "Upload photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setUploading(true);
                    try {
                      await api(`/api/merchant/businesses/${biz._id}/photo`, { body: { dataUrl: await toDataUrl(f) } });
                      await loadAll();
                      toast.success("Cover photo updated", { emoji: "📸" });
                    } catch (x) {
                      toast.error(x);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
            </section>
          )}

          {biz && biz.status !== "rejected" && <ListingDetails key={biz._id} biz={biz} onSaved={loadAll} />}

          {/* creator campaigns */}
          <section aria-labelledby="campaigns-h">
            <div className="flex items-center justify-between gap-3">
              <h2 id="campaigns-h" className="section-title">Creator campaigns</h2>
              <Link href="/creators" className="link inline-flex items-center gap-1 text-sm">
                Hire a creator <Icon name="arrowRight" size={14} />
              </Link>
            </div>
            {campaigns.length === 0 ? (
              <p className="mt-1 text-sm text-ink-3">No campaigns yet. Local creators post about you and you see exactly how many customers they bring.</p>
            ) : (
              <ul className="mt-1">
                {campaigns.map((c) => (
                  <li key={c._id} className="row items-start text-sm">
                    <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-md bg-subtle text-lg">{c.creator.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-semibold text-ink">
                        @{c.creator.handle} <span className="font-normal text-ink-3">for {c.business.name}</span>
                      </p>
                      <p className="text-xs tabular-nums text-ink-3">
                        ₹{c.budget}
                        {c.deal ? ` · ${c.deal.redeemedCount} walked in / ${c.deal.claimedCount} claimed` : ""}
                      </p>
                      {c.status === "posted" && (
                        <button
                          onClick={async () => {
                            try {
                              await api(`/api/campaigns/${c._id}/complete`, { method: "POST" });
                              const r = await api<{ items: CampaignRow[] }>("/api/merchant-campaigns");
                              setCampaigns(r.items);
                            } catch (x) {
                              toast.error(x);
                            }
                          }}
                          className="btn-secondary btn-sm mt-2"
                        >
                          Mark done
                        </button>
                      )}
                    </div>
                    <span className={`${c.status === "completed" ? "badge-success" : c.status === "posted" ? "badge-info" : "badge"} capitalize`}>{c.status}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
