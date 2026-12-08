"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, assetUrl, isLive, type Business, type Deal } from "@/lib/api";
import { compact, kindLabel, mapsLink, untilIST, whenIST } from "@/lib/format";
import { CATEGORIES } from "@/lib/site";
import { useAuth } from "../Auth";
import { useCoupon } from "../ui/Coupon";
import { shareNative, shareWhatsApp, WhatsAppShare } from "../ui/Share";
import { track } from "@/lib/track";
import { Countdown } from "../ui/Countdown";
import { Icon, WhatsAppIcon } from "../ui/Icon";
import { BizAvatar, SectionHeader } from "../ui/Primitives";
import { endsLabel } from "../pulse/Cards";
import { toast } from "@/components/ui/Toast";
import { RatingStars, Reviews } from "./Reviews";

type Me = { following: boolean; notified: boolean; claims: Record<string, string> };

const categoryOf = (kind: Business["kind"]) =>
  (Object.entries(CATEGORIES) as [keyof typeof CATEGORIES, (typeof CATEGORIES)[keyof typeof CATEGORIES]][]).find(([, c]) => (c.kinds as readonly string[]).includes(kind));

/* Quick actions: labelled icon buttons, four across on phones, two across in the desktop side column. */
const quick =
  "btn-secondary h-auto min-h-14 flex-col gap-1 px-1 py-2 text-xs sm:min-h-10 sm:flex-row sm:gap-2 sm:px-3 sm:py-0 sm:text-sm lg:justify-start lg:[&:last-child:nth-child(odd)]:col-span-2";

export default function BusinessView({ business: b, deals }: { business: Business; deals: Deal[] }) {
  const { user, withLogin } = useAuth();
  const { claim, show } = useCoupon();
  const [meState, setMe] = useState<Me | null>(null);
  const me = user ? meState : null;
  const [followers, setFollowers] = useState(b.followersCount);
  const [notifyCount, setNotifyCount] = useState(b.opening.notifyCount);
  const [rating, setRating] = useState(b.rating);
  const hidden = b.status === "pending" || b.status === "rejected";
  const soon = b.opening.status === "coming_soon";
  const live = isLive(b);
  const category = categoryOf(b.kind);
  const directions = mapsLink(live && b.live?.location ? b.live.location.coordinates : b.location.coordinates);
  const price = "₹".repeat(b.priceLevel || 1);

  useEffect(() => {
    if (!user) return;
    api<{ me?: Me }>(`/api/businesses/${b.slug}`).then((r) => setMe(r.me ?? null)).catch(() => {});
  }, [user, b.slug]);

  const follow = () =>
    withLogin(async () => {
      try {
        const r = await api<{ following: boolean }>(`/api/businesses/${b.slug}/follow`, { method: "POST" });
        setMe((m) => ({ ...(m ?? { notified: false, claims: {} }), following: r.following }));
        setFollowers((n) => n + (r.following ? 1 : -1));
        if (r.following) toast.success(`Following ${b.name}`, { emoji: b.emoji, description: "You'll hear when they go live or drop a deal." });
        else toast.info(`Unfollowed ${b.name}`);
      } catch (x) {
        toast.error(x);
      }
    }, "follow");

  const notify = () =>
    withLogin(async () => {
      try {
        const r = await api<{ added: boolean }>(`/api/businesses/${b.slug}/notify`, { method: "POST" });
        setMe((m) => ({ ...(m ?? { following: false, claims: {} }), notified: true }));
        if (r.added) setNotifyCount((n) => n + 1);
        toast.success(`We'll ping you when ${b.name} opens`, { emoji: "🔔" });
      } catch (x) {
        toast.error(x);
      }
    }, "notify");

  const shareText = soon ? `${b.name} opens soon in ${b.area}! Tap "Notify me" on Nukkad:` : deals[0] ? `${b.name} (${b.area}) has a deal on Nukkad: ${deals[0].title}.` : `Check out ${b.name} in ${b.area} on Nukkad:`;
  const whatsapp = () => shareWhatsApp(shareText, `/b/${b.slug}`, "biz");
  const nativeShare = () => shareNative(shareText, `/b/${b.slug}`, "biz");

  return (
    <main className="page">
      {hidden && (
        <p role="status" className="mb-5 flex items-start gap-2 rounded-lg border border-warning/25 bg-warning-soft px-4 py-3 text-sm font-medium text-warning">
          <Icon name="info" size={16} className="mt-0.5" />
          {b.status === "pending" ? "Preview: only you can see this page until Nukkad approves it." : "Preview: this listing was sent back. Fix it from your dashboard."}
        </p>
      )}

      {/* header */}
      <section aria-labelledby="biz-name">
        <nav aria-label="Breadcrumb" className="mb-3 flex flex-wrap items-center gap-1 text-sm text-ink-3">
          <Link href="/pulse" className="hover:text-ink hover:underline">What&apos;s on</Link>
          {category && b.city && (
            <>
              <Icon name="chevronRight" size={14} />
              <Link href={`/${b.city}/${category[0]}`} className="hover:text-ink hover:underline">{category[1].title}</Link>
            </>
          )}
        </nav>
        {b.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={assetUrl(b.photo)} alt="" className="mb-4 h-40 w-full rounded-lg border border-line object-cover sm:h-52" />
        )}
        <div className="flex items-start gap-4">
          <BizAvatar b={{ emoji: b.emoji, theme: b.theme }} size={56} />
          <div className="min-w-0 flex-1">
            <h1 id="biz-name" className="page-title leading-tight">{b.name}</h1>
            <p className="mt-1 text-sm text-ink-2">
              {kindLabel[b.kind]} · {b.area} · {price}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
              {rating.count ? (
                <a href="#reviews" className="inline-flex items-center gap-1.5 text-ink hover:underline">
                  <RatingStars value={rating.avg} />
                  <span className="font-semibold tabular-nums">{rating.avg.toFixed(1)}</span>
                  <span className="text-ink-3">({rating.count})</span>
                </a>
              ) : (
                <a href="#reviews" className="text-ink-3 hover:underline">No reviews yet</a>
              )}
              <span className="tabular-nums text-ink-3">{compact(followers)} followers</span>
            </p>
          </div>
        </div>
        {(live || b.verified || soon) && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {live && (
              <span className="badge-success">
                <span className="live-dot mr-0.5" /> Live {b.live?.until && untilIST(b.live.until)}
              </span>
            )}
            {soon && <span className="badge-accent"><Icon name="clock" size={12} /> Opening soon</span>}
            {b.verified && <span className="badge-info"><Icon name="check" size={12} /> Verified</span>}
          </div>
        )}
        {b.tagline && <p className="mt-3 max-w-2xl text-ink-2">{b.tagline}</p>}
      </section>

      <div className="mt-6 grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-x-10">
        {/* side column on desktop; on phones its pieces slot into the single column via `order` */}
        <aside aria-label="Actions and details" className="contents lg:col-start-2 lg:row-start-1 lg:block lg:space-y-6 lg:self-start lg:sticky lg:top-20">
          <div className="order-1 min-w-0 space-y-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2 sm:space-y-0 lg:block lg:space-y-2 lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:p-4">
            <button type="button" onClick={follow} aria-pressed={!!me?.following} className={`w-full sm:w-auto sm:px-6 lg:w-full ${me?.following ? "btn-secondary" : "btn-primary"}`}>
              <Icon name={me?.following ? "check" : "plus"} size={16} />
              {me?.following ? "Following" : "Follow"}
            </button>
            <p className="text-center text-xs text-ink-3 sm:order-last sm:basis-full sm:text-left lg:text-center">
              {me?.following ? "Their updates land in your inbox." : b.kind === "food_truck" ? "Get an alert when it parks nearby." : soon ? "Hear about opening day and launch deals." : "Hear about new deals first."}
            </p>
            <div className={`grid gap-2 pt-1 sm:flex sm:pt-0 lg:grid lg:grid-cols-2 lg:pt-1 ${b.phone ? "grid-cols-4" : "grid-cols-3"}`}>
              <a href={directions} target="_blank" rel="noreferrer" onClick={() => track("directions_tap", { slug: b.slug })} className={quick}>
                <Icon name="navigation" size={18} />
                Directions
              </a>
              {b.phone && (
                <a href={`tel:+91${b.phone}`} onClick={() => track("call_tap", { slug: b.slug })} className={quick}>
                  <Icon name="phone" size={18} />
                  Call
                </a>
              )}
              {!hidden && (
                <>
                  <button type="button" onClick={whatsapp} className={quick}>
                    <WhatsAppIcon size={18} className="text-[#128C7E]" />
                    WhatsApp
                  </button>
                  <button type="button" onClick={nativeShare} aria-label="Share or copy link" className={quick}>
                    <Icon name="share" size={18} />
                    Share
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="order-5 min-w-0 lg:rounded-lg lg:border lg:border-line lg:bg-surface lg:p-4">
            <h2 className="section-title mb-2 lg:text-base">Details</h2>
            <dl className="divide-y divide-line border-y border-line text-sm lg:border-b-0 lg:border-t-0">
              {b.hours && (
                <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5">
                  <dt className="text-ink-3">Hours</dt>
                  <dd className="text-ink">{b.hours}</dd>
                </div>
              )}
              <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5">
                <dt className="text-ink-3">Price</dt>
                <dd className="text-ink">{price}</dd>
              </div>
              <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5">
                <dt className="text-ink-3">Address</dt>
                <dd className="text-ink">
                  {b.address ?? b.area}
                  <a href={mapsLink(b.location.coordinates)} target="_blank" rel="noreferrer" className="link mt-0.5 flex items-center gap-1">
                    Open in Maps <Icon name="external" size={13} />
                  </a>
                </dd>
              </div>
              {b.phone && (
                <div className="grid grid-cols-[5.5rem_1fr] gap-3 py-2.5">
                  <dt className="text-ink-3">Phone</dt>
                  <dd><a href={`tel:+91${b.phone}`} onClick={() => track("call_tap", { slug: b.slug })} className="link tabular-nums">+91 {b.phone}</a></dd>
                </div>
              )}
            </dl>
          </div>
        </aside>

        <div className="contents lg:col-start-1 lg:row-start-1 lg:block lg:space-y-10">
          {soon && b.opening.date && (
            <div className="order-2 min-w-0 rounded-lg border border-line bg-surface p-4 sm:p-5">
              <p className="text-sm font-medium text-accent-ink">Grand opening · {whenIST(b.opening.date)}</p>
              <div className="mt-2 text-ink">
                <Countdown to={b.opening.date} />
              </div>
              <button type="button" onClick={notify} aria-pressed={!!me?.notified} className={`mt-4 w-full sm:w-auto ${me?.notified ? "btn-secondary text-success" : "btn-accent"}`}>
                <Icon name={me?.notified ? "check" : "bell"} size={16} />
                {me?.notified ? "You'll get an alert on opening day" : "Notify me on opening day"}
              </button>
              <p className="mt-2 text-xs tabular-nums text-ink-3">{compact(notifyCount)} people waiting</p>
            </div>
          )}

          {live && b.live?.spot && (
            <div className="order-2 min-w-0 rounded-lg border border-success/25 bg-success-soft p-4 sm:p-5">
              <p className="flex items-center gap-2 text-sm font-semibold text-success">
                <span className="live-dot" /> Parked right now{b.live.until ? ` · ${untilIST(b.live.until)}` : ""}
              </p>
              <p className="mt-1 text-lg font-semibold text-ink">{b.live.spot}</p>
              {b.live.location && (
                <a href={mapsLink(b.live.location.coordinates)} target="_blank" rel="noreferrer" onClick={() => track("directions_tap", { slug: b.slug })} className="btn-secondary mt-3 w-full sm:w-auto">
                  <Icon name="navigation" size={16} /> Get directions
                </a>
              )}
            </div>
          )}

          {deals.length > 0 && (
            <section aria-labelledby="deals-title" className="order-3 min-w-0">
              <SectionHeader
                id="deals-title"
                title={<span className="flex items-center gap-2"><Icon name="ticket" size={18} className="text-ink-3" />Deals <span className="text-sm font-medium tabular-nums text-ink-3">{deals.length}</span></span>}
                description="Claim, then show the code at the counter"
              />
              <ul className="divide-y divide-line border-y border-line">
                {deals.map((d) => {
                  const code = me?.claims[d._id];
                  return (
                    <li key={d._id} className="flex items-center gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold leading-snug text-ink">{d.title}</p>
                        {d.description && <p className="mt-0.5 text-sm text-ink-2">{d.description}</p>}
                        <p className="mt-0.5 text-xs tabular-nums text-ink-3">
                          {Math.max(0, d.limit - d.claimedCount)} left · {endsLabel(d.endsAt)}
                        </p>
                      </div>
                      {!hidden && <WhatsAppShare what="deal" path={`/b/${b.slug}`} label={`Share ${d.title} on WhatsApp`} text={`${d.title} at ${b.name}, ${b.area}. Claim it free on Nukkad:`} />}
                      {code ? (
                        <button type="button" onClick={() => show({ code, deal: d._id, title: d.title, business: b, endsAt: d.endsAt })} className="btn-secondary shrink-0 px-3">
                          <Icon name="qr" size={16} /> View code
                        </button>
                      ) : (
                        <button type="button" onClick={() => claim(d._id, d.title, b, d.endsAt)} className="btn-primary shrink-0 px-4">
                          Claim
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section aria-labelledby="about-title" className="order-4 min-w-0">
            <SectionHeader id="about-title" title="About" />
            <p className="max-w-2xl leading-relaxed text-ink-2">{b.description || b.tagline || `${kindLabel[b.kind]} in ${b.area}.`}</p>
            {b.tags.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Tags">
                {b.tags.map((t) => (
                  <li key={t} className="badge">#{t}</li>
                ))}
              </ul>
            )}
          </section>

          {!hidden && (
            <div className="order-6 min-w-0">
              <Reviews business={b} onRating={setRating} />
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
