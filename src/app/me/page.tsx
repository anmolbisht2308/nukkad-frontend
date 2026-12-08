"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Auth";
import { useCoupon } from "@/components/ui/Coupon";
import { api, type Claim } from "@/lib/api";
import { whenIST } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, ErrorState, PageHeader, Segmented } from "@/components/ui/Primitives";

type Tier = { name: string; emoji: string; next: number | null };
type Points = { points: number; tier: Tier; history: { _id: string; amount: number; reason: string; createdAt: string }[] };
type Leader = { name: string; points: number; tier: Tier };

function SkeletonList({ n = 3, h = "h-16" }: { n?: number; h?: string }) {
  return (
    <div aria-hidden className="space-y-2">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className={`skeleton ${h}`} />
      ))}
    </div>
  );
}

export default function Me() {
  const { user, ready, withLogin } = useAuth();
  const { show } = useCoupon();
  const [tab, setTab] = useState<"coupons" | "points">("coupons");
  const [claims, setClaims] = useState<Claim[] | null>(null);
  const [claimsErr, setClaimsErr] = useState(false);
  const [pts, setPts] = useState<Points | null>(null);
  const [ptsErr, setPtsErr] = useState(false);
  const [leaders, setLeaders] = useState<Leader[] | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    api<{ top: Leader[] }>("/api/leaderboard", { auth: false })
      .then((r) => setLeaders(r.top))
      .catch(() => setLeaders([]));
  }, []);
  useEffect(() => {
    if (!user) return;
    api<{ claims: Claim[] }>("/api/me/claims")
      .then((r) => {
        setClaimsErr(false);
        setClaims(r.claims);
      })
      .catch(() => setClaimsErr(true));
    api<Points>("/api/me/points")
      .then((r) => {
        setPtsErr(false);
        setPts(r);
      })
      .catch(() => setPtsErr(true));
  }, [user, tick]);

  if (ready && !user)
    return (
      <main className="page-narrow">
        <PageHeader title="Your Nukkad" description="Coupons, bookings and Nukkad Points, all in one place." />
        <EmptyState
          className="mt-8"
          icon="user"
          title="Log in to see your coupons and points"
          body="Everything you claim, book and earn shows up here."
          action={
            <button onClick={() => withLogin()} className="btn-primary">
              Log in
            </button>
          }
        />
      </main>
    );

  const retry = () => setTick((x) => x + 1);
  const progress = pts?.tier.next ? Math.min(100, (pts.points / pts.tier.next) * 100) : 100;
  const active = claims?.filter((c) => c.status !== "redeemed").length ?? 0;

  return (
    <main className="page-narrow max-w-3xl">
      <PageHeader
        title={`Hi ${user?.name ?? "there"}`}
        description="Your coupons, bookings and Nukkad Points."
        actions={
          <>
            <Link href="/bookings" className="btn-secondary btn-sm">
              <Icon name="calendar" size={16} /> My bookings
            </Link>
            <Link href="/inbox" className="btn-secondary btn-sm">
              <Icon name="bell" size={16} /> Notifications
            </Link>
          </>
        }
      />

      {/* points + tier as one stat strip */}
      <section aria-labelledby="pts-title" className="mt-6">
        <h2 id="pts-title" className="sr-only">
          Nukkad Points
        </h2>
        {ptsErr ? (
          <ErrorState message="Couldn't load your points." onRetry={retry} />
        ) : !pts ? (
          <div aria-hidden className="skeleton h-[7.5rem]" />
        ) : (
          <div className="panel">
            <dl className="grid grid-cols-3 divide-x divide-line">
              <div className="px-3 py-3 sm:px-5 sm:py-4">
                <dt className="stat-label">Points</dt>
                <dd className="stat-value">{pts.points.toLocaleString("en-IN")}</dd>
              </div>
              <div className="px-3 py-3 sm:px-5 sm:py-4">
                <dt className="stat-label">Tier</dt>
                <dd className="mt-1 flex items-center gap-1 text-base font-semibold leading-tight text-ink sm:gap-1.5 sm:text-lg">
                  <span aria-hidden>{pts.tier.emoji}</span>
                  <span className="min-w-0 break-words">{pts.tier.name}</span>
                </dd>
              </div>
              <div className="px-3 py-3 sm:px-5 sm:py-4">
                <dt className="stat-label">Next tier</dt>
                <dd className="stat-value">{pts.tier.next ? (pts.tier.next - pts.points).toLocaleString("en-IN") : <span className="text-lg">Top tier</span>}</dd>
              </div>
            </dl>
            <div className="border-t border-line px-3 py-3 sm:px-5">
              <div
                role="progressbar"
                aria-label="Progress to the next tier"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                className="h-1.5 overflow-hidden rounded-full bg-subtle"
              >
                <div className="h-full rounded-full bg-accent transition-[width] duration-200" style={{ width: `${progress}%` }} />
              </div>
              <p className="hint mt-2">
                {pts.tier.next ? `${(pts.tier.next - pts.points).toLocaleString("en-IN")} points to the next tier. ` : "You're on the top tier. "}
                Earn points when you redeem deals, book turfs, join games, RSVP to events and enter tournaments.
              </p>
            </div>
          </div>
        )}
      </section>

      <Segmented
        className="mt-8"
        label="Coupons or points"
        value={tab}
        onChange={setTab}
        options={[
          { value: "coupons", label: "My coupons", count: claims ? active : undefined },
          { value: "points", label: "Points & leaderboard" },
        ]}
      />

      {tab === "coupons" ? (
        <section aria-label="My coupons" className="mt-4">
          {claimsErr ? (
            <ErrorState message="Couldn't load your coupons." onRetry={retry} />
          ) : !claims ? (
            <SkeletonList h="h-20" />
          ) : claims.length === 0 ? (
            <EmptyState
              icon="ticket"
              title="No coupons yet"
              body="Claim a deal on City Pulse and its code shows up here."
              action={
                <Link href="/pulse" className="btn-primary">
                  Find deals
                </Link>
              }
            />
          ) : (
            <ul className="panel divide-y divide-line">
              {claims.map((c) => {
                const used = c.status === "redeemed";
                return (
                  <li key={c._id} className="flex flex-wrap items-center gap-x-3 gap-y-3 p-4 sm:flex-nowrap">
                    <BizAvatar b={c.business} size={44} className={used ? "opacity-60" : ""} />
                    <div className="min-w-0 flex-1 basis-[calc(100%-3.5rem)] sm:basis-auto">
                      <p className="text-sm text-ink-3">{c.business.name}</p>
                      <p className={`font-semibold leading-snug ${used ? "text-ink-2" : "text-ink"}`}>{c.deal.title}</p>
                      <p className="text-xs text-ink-3">{used ? `Used ${c.redeemedAt ? whenIST(c.redeemedAt) : ""}` : `Valid till ${whenIST(c.deal.endsAt)}`}</p>
                    </div>
                    <div className="ml-14 flex shrink-0 items-center gap-2 sm:ml-0">
                      <span className={`rounded-sm px-2 py-1 font-mono text-sm font-semibold tracking-wider ${used ? "bg-subtle text-ink-3 line-through" : "border border-line-strong text-ink"}`}>{c.code}</span>
                      {used ? (
                        <span className="badge">Used</span>
                      ) : (
                        <button type="button" onClick={() => show({ code: c.code, deal: c.deal._id, title: c.deal.title, business: c.business, endsAt: c.deal.endsAt })} className="btn-primary btn-sm">
                          <Icon name="qr" size={15} /> View code
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : (
        <div className="mt-4 grid gap-8 md:grid-cols-2">
          <section aria-labelledby="hist-title">
            <h2 id="hist-title" className="section-title mb-2">
              History
            </h2>
            {ptsErr ? (
              <ErrorState message="Couldn't load your points." onRetry={retry} />
            ) : !pts ? (
              <SkeletonList h="h-10" />
            ) : pts.history.length === 0 ? (
              <EmptyState icon="coins" title="No points yet" body="Redeem your first deal to start earning." />
            ) : (
              <ul className="border-t border-line">
                {pts.history.map((h) => (
                  <li key={h._id} className="row">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-ink">{h.reason}</p>
                      <p className="text-xs text-ink-3">{whenIST(h.createdAt)}</p>
                    </div>
                    <span className="shrink-0 text-sm font-semibold tabular-nums text-success">+{h.amount}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="lb-title">
            <h2 id="lb-title" className="section-title mb-2">
              City leaderboard
            </h2>
            {!leaders ? (
              <SkeletonList h="h-10" n={5} />
            ) : leaders.length === 0 ? (
              <EmptyState icon="trophy" title="No one on the board yet" body="Earn points to be the first name here." />
            ) : (
              <ol className="border-t border-line">
                {leaders.map((l, i) => (
                  <li key={l.name + i} className="row">
                    <span className={`grid size-7 shrink-0 place-items-center rounded-sm text-sm font-semibold tabular-nums ${i < 3 ? "bg-accent-soft text-accent-ink" : "text-ink-3"}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1 text-sm font-medium text-ink [overflow-wrap:anywhere]">{l.name}</span>
                    <span className="hidden shrink-0 text-xs text-ink-3 xs:inline">
                      <span aria-hidden>{l.tier.emoji}</span> {l.tier.name}
                    </span>
                    <span className="w-14 shrink-0 text-right text-sm font-semibold tabular-nums text-ink">{l.points.toLocaleString("en-IN")}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
