"use client";

import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api";
import { toast } from "@/components/ui/Toast";
import { Icon } from "@/components/ui/Icon";
import { ErrorState } from "@/components/ui/Primitives";

/* The admin "Numbers" tab: GET /api/admin/weekly (docs/launch/analytics.md, section 9).
   Every field is optional on purpose: metrics whose events aren't live yet show a dash, never a misleading 0. */

type N = number | null | undefined;
type Weekly = {
  city?: string;
  week?: string;
  final?: boolean;
  northStar?: { verifiedVisits?: N; redeemedCoupons?: N; playedBookings?: N; prev?: N; changePct?: N; trend?: { week: string; verifiedVisits: N }[]; target?: { week6?: N } };
  merchants?: { active?: N; wentLive?: N; postedDeal?: N; redeemed?: N; venueWork?: N; prev?: N; target?: { week2?: N } };
  claimRedeem?: { claims?: N; redeemed48h?: N; rate48h?: N; final?: boolean };
  returning?: { returning?: N; returningPct?: N; target?: N };
  truckHours?: { hours?: N; trucks?: N; prev?: N };
  newListings?: { listings?: N; perListing?: N; each?: { slug: string; name: string; pull: N }[] };
  channels?: { source: string; sessions?: N; newUsers?: N; verifiedVisits?: N; byContent?: { content: string; sessions?: N }[] }[];
  funnels?: {
    deal?: { sessions?: N; discover?: N; claimTap?: N; claimGate?: N; claims?: N; redeemed?: N };
    play?: { sessions?: N; play?: N; bookStart?: N; bookings?: N; played?: N; noShow?: N };
    merchant?: { listViews?: N; listStart?: N; submitted?: N; approved?: N };
  };
  web?: { sessions?: N; pageViews?: N; topPages?: { path: string; views: N }[]; hindiShare?: N };
  hygiene?: { unmarkedBookings?: { venue: string; n: number }[]; pendingListings?: N; redeemRefused?: Record<string, N> };
};

const ok = (v: N): v is number => typeof v === "number" && Number.isFinite(v);
const num = (v: N) => (ok(v) ? v.toLocaleString("en-IN") : "–");
const pct = (v: N) => (ok(v) ? `${Math.round(v * 10) / 10}%` : "–");
const change = (now: N, prev: N) => (ok(now) && ok(prev) && prev > 0 ? Math.round(((now - prev) / prev) * 1000) / 10 : null);

/** Monday YYYY-MM-DD ± n weeks. */
const shiftWeek = (week: string, n: number) => {
  const d = new Date(`${week}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 7 * n);
  return d.toISOString().slice(0, 10);
};
const weekLabel = (week?: string) => (week ? new Date(`${week}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }) : "–");

function Change({ value }: { value: number | null }) {
  if (value === null) return null;
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-sm font-medium tabular-nums ${up ? "text-success" : "text-danger"}`}>
      <span aria-hidden>{up ? "▲" : "▼"}</span>
      {Math.abs(value)}%<span className="sr-only">{up ? " up" : " down"} on last week</span>
    </span>
  );
}

function Tile({ label, value, sub, delta, target }: { label: string; value: string; sub?: string; delta?: number | null; target?: string }) {
  return (
    <div className="bg-surface p-4">
      <p className="text-sm text-ink-3">{label}</p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="stat-value">{value}</span>
        {delta !== undefined && <Change value={delta} />}
      </p>
      {sub && <p className="mt-0.5 text-xs text-ink-3">{sub}</p>}
      {target && <p className="mt-0.5 text-xs text-ink-3">Target {target}</p>}
    </div>
  );
}

/** 8-week North Star trend: one series, so no legend; hover or focus a bar for its value. */
function Trend({ trend }: { trend: { week: string; verifiedVisits: N }[] }) {
  const max = Math.max(1, ...trend.map((t) => (ok(t.verifiedVisits) ? t.verifiedVisits : 0)));
  return (
    <div>
      <ul className="flex h-16 items-end gap-1" aria-label="Verified visits, last 8 weeks">
        {trend.map((t) => {
          const v = ok(t.verifiedVisits) ? t.verifiedVisits : 0;
          return (
            <li key={t.week} className="group relative flex h-full flex-1 items-end" tabIndex={0} aria-label={`Week of ${weekLabel(t.week)}: ${num(t.verifiedVisits)}`}>
              <span className="block w-full rounded-t-[4px] bg-accent transition-opacity group-hover:opacity-80" style={{ height: `${Math.max(4, (v / max) * 100)}%` }} />
              <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-white group-hover:block group-focus:block">
                {weekLabel(t.week)}: {num(t.verifiedVisits)}
              </span>
            </li>
          );
        })}
      </ul>
      <div className="mt-1 flex justify-between text-xs text-ink-3">
        <span>{weekLabel(trend[0]?.week)}</span>
        <span>{weekLabel(trend.at(-1)?.week)}</span>
      </div>
    </div>
  );
}

/** A funnel as horizontal bars, each step's count and the share kept from the step before. */
function Funnel({ title, steps }: { title: string; steps: [string, N][] }) {
  const top = Math.max(1, ...steps.map(([, v]) => (ok(v) ? v : 0)));
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <ol className="mt-2 space-y-1.5">
        {steps.map(([label, v], i) => {
          const prev = i ? steps[i - 1][1] : null;
          const kept = ok(v) && ok(prev) && prev > 0 ? Math.round((v / prev) * 100) : null;
          return (
            <li key={label} className="grid grid-cols-[7.5rem_minmax(0,1fr)_3.5rem] items-center gap-2 text-sm">
              <span className="truncate text-ink-2">{label}</span>
              <span className="h-3 rounded-full bg-subtle" title={`${label}: ${num(v)}`}>
                <span className="block h-3 rounded-full bg-ink" style={{ width: ok(v) ? `${Math.max(2, (v / top) * 100)}%` : 0 }} />
              </span>
              <span className="text-right tabular-nums text-ink">
                {num(v)}
                {kept !== null && <span className="block text-[11px] text-ink-3">{kept}%</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** analytics.md section 10, ready to paste into WhatsApp or notes. */
function summary(d: Weekly) {
  const ns = d.northStar ?? {};
  const f = d.funnels ?? {};
  const ch = (d.channels ?? []).map((c) => `  ${c.source}  ${num(c.sessions)} → ${num(c.newUsers)} → ${num(c.verifiedVisits)}`).join("\n");
  const delta = change(ns.verifiedVisits, ns.prev);
  return [
    `NUKKAD · ${(d.city ?? "bareilly").toUpperCase()} · Week of ${weekLabel(d.week)} (${d.final ? "Final" : "Provisional"})`,
    "",
    `NORTH STAR  Verified visits: ${num(ns.verifiedVisits)}${delta !== null ? ` (${delta >= 0 ? "+" : ""}${delta}% vs ${num(ns.prev)})` : ""}`,
    `            = ${num(ns.redeemedCoupons)} coupons redeemed + ${num(ns.playedBookings)} games played`,
    "",
    "SUPPORTING",
    `  Active merchants                  ${num(d.merchants?.active)}  (last wk ${num(d.merchants?.prev)})`,
    `  Claim → redeem in 48 h            ${pct(d.claimRedeem?.rate48h)}`,
    `  Returning users (WoW)             ${pct(d.returning?.returningPct)}`,
    `  Live truck-hours                  ${num(d.truckHours?.hours)}  (last wk ${num(d.truckHours?.prev)})`,
    `  Follows + notify per new listing  ${num(d.newListings?.perListing)}`,
    "",
    "CHANNELS (sessions → new users → verified visits)",
    ch || "  –",
    "",
    "FUNNELS",
    `  Deal:  sessions ${num(f.deal?.sessions)} → pulse/business ${num(f.deal?.discover)} → claim tap ${num(f.deal?.claimTap)} → claims ${num(f.deal?.claims)} → redeemed ${num(f.deal?.redeemed)}`,
    `  Play:  sessions ${num(f.play?.sessions)} → /play ${num(f.play?.play)} → slot picked ${num(f.play?.bookStart)} → booked ${num(f.play?.bookings)} → played ${num(f.play?.played)} (no-show ${num(f.play?.noShow)})`,
    `  Merchant: /list ${num(f.merchant?.listViews)} → started ${num(f.merchant?.listStart)} → submitted ${num(f.merchant?.submitted)} → approved ${num(f.merchant?.approved)}`,
    "",
    "WHAT WORKED / WHAT DIDN'T",
    "  1. ",
    "  2. ",
    "  3. ",
  ].join("\n");
}

export function Numbers() {
  const [week, setWeek] = useState<string | undefined>(undefined);
  const [latest, setLatest] = useState<string | undefined>(undefined);
  const [data, setData] = useState<{ key: string; d: Weekly } | null>(null);
  const [state, setState] = useState<{ key: string; kind: "missing" | "error" } | null>(null);
  const [retry, setRetry] = useState(0);
  const key = `${week ?? "latest"}:${retry}`;

  useEffect(() => {
    let alive = true;
    api<Weekly>(`/api/admin/weekly${week ? `?week=${week}` : ""}`)
      .then((d) => {
        if (!alive) return;
        setData({ key, d });
        setState(null);
        if (!week && d.week) setLatest(d.week);
      })
      .catch((e) => alive && setState({ key, kind: e instanceof ApiError && e.status === 404 ? "missing" : "error" }));
    return () => {
      alive = false;
    };
  }, [week, key]);

  const failed = state?.key === key ? state.kind : null;
  if (failed === "missing")
    return (
      <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-sm text-ink-2">
        Weekly numbers aren&apos;t switched on in the API yet. They appear here once it serves /api/admin/weekly.
      </p>
    );
  if (failed === "error") return <ErrorState message="Couldn't load the weekly numbers." onRetry={() => setRetry((x) => x + 1)} />;
  const d = data?.key === key ? data.d : null;
  if (!d)
    return (
      <div aria-hidden className="space-y-4">
        <div className="skeleton h-40 w-full rounded-lg" />
        <div className="skeleton h-28 w-full rounded-lg" />
      </div>
    );

  const ns = d.northStar ?? {};
  const shown = d.week ?? week;
  const todo = [
    ...(d.hygiene?.unmarkedBookings ?? []).map((u) => `${u.n} booking${u.n === 1 ? "" : "s"} at ${u.venue} not marked played: call them`),
    ...(ok(d.hygiene?.pendingListings) && d.hygiene!.pendingListings! > 0 ? [`${d.hygiene!.pendingListings} listing${d.hygiene!.pendingListings === 1 ? "" : "s"} waiting for approval`] : []),
    ...(ok(d.hygiene?.redeemRefused?.not_found) && d.hygiene!.redeemRefused!.not_found! > 0 ? [`${d.hygiene!.redeemRefused!.not_found} wrong codes typed at counters`] : []),
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => shown && setWeek(shiftWeek(shown, -1))} disabled={!shown} className="btn-icon" aria-label="Previous week">
            <Icon name="chevronLeft" size={18} />
          </button>
          <p className="min-w-[9rem] text-center font-semibold text-ink">Week of {weekLabel(shown)}</p>
          <button type="button" onClick={() => shown && setWeek(shiftWeek(shown, 1))} disabled={!shown || !latest || shown >= latest} className="btn-icon" aria-label="Next week">
            <Icon name="chevronRight" size={18} />
          </button>
          <span className={`ml-2 ${d.final ? "badge-success" : "badge-warning"}`}>{d.final ? "Final" : "Provisional until Wed"}</span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={() =>
            navigator.clipboard
              .writeText(summary(d))
              .then(() => toast.success("Copied", { emoji: "📋", description: "Paste it into WhatsApp or your notes." }))
              .catch(() => toast.error("Couldn't copy"))
          }
        >
          <Icon name="copy" size={16} /> Copy as text
        </button>
      </div>

      <section aria-labelledby="ns-h" className="panel grid gap-5 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:p-5">
        <div>
          <h2 id="ns-h" className="text-sm text-ink-3">Verified visits this week</h2>
          <p className="mt-1 flex items-baseline gap-3">
            <span className="font-display text-5xl leading-none text-ink">{num(ns.verifiedVisits)}</span>
            <Change value={ok(ns.changePct) ? Math.round(ns.changePct * 10) / 10 : change(ns.verifiedVisits, ns.prev)} />
          </p>
          <p className="mt-2 text-sm text-ink-2">
            {num(ns.redeemedCoupons)} coupons redeemed · {num(ns.playedBookings)} games played
          </p>
          <p className="mt-0.5 text-xs text-ink-3">Target {ok(ns.target?.week6) ? ns.target!.week6 : 100} a week by week 6</p>
        </div>
        {ns.trend && ns.trend.length > 0 && <Trend trend={ns.trend} />}
      </section>

      <section aria-label="Supporting numbers" className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-line bg-line lg:grid-cols-5">
        <Tile label="Active merchants" value={num(d.merchants?.active)} delta={change(d.merchants?.active, d.merchants?.prev)} target={`${ok(d.merchants?.target?.week2) ? d.merchants!.target!.week2 : 20} by week 2`} />
        <Tile label="Claim → redeem (48 h)" value={pct(d.claimRedeem?.rate48h)} sub={`${num(d.claimRedeem?.redeemed48h)} of ${num(d.claimRedeem?.claims)} claims`} />
        <Tile label="Returning users" value={pct(d.returning?.returningPct)} target={`${ok(d.returning?.target) ? d.returning!.target : 25}%`} />
        <Tile label="Live truck-hours" value={num(d.truckHours?.hours)} delta={change(d.truckHours?.hours, d.truckHours?.prev)} sub={`${num(d.truckHours?.trucks)} trucks`} />
        <Tile label="Pull per new listing" value={num(d.newListings?.perListing)} sub={`${num(d.newListings?.listings)} new listings`} />
      </section>

      {todo.length > 0 && (
        <section aria-labelledby="todo-h">
          <h2 id="todo-h" className="section-title mb-2">To do</h2>
          <ul className="space-y-1.5">
            {todo.map((t) => (
              <li key={t} className="flex items-start gap-2 text-sm text-ink-2">
                <Icon name="alert" size={15} className="mt-0.5 shrink-0 text-warning" />
                {t}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="ch-h">
        <h2 id="ch-h" className="section-title mb-2">Channels</h2>
        {d.channels?.length ? (
          <div className="overflow-x-auto rounded-lg border border-line bg-surface">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Source</th>
                  <th className="text-right">Sessions</th>
                  <th className="text-right">New users</th>
                  <th className="text-right">Verified visits</th>
                </tr>
              </thead>
              <tbody>
                {d.channels.map((c) => (
                  <tr key={c.source}>
                    <td>
                      {c.byContent?.length ? (
                        <details>
                          <summary className="cursor-pointer">{c.source}</summary>
                          <ul className="mt-1 space-y-0.5 text-xs text-ink-3">
                            {c.byContent.map((x) => (
                              <li key={x.content}>
                                {x.content}: {num(x.sessions)}
                              </li>
                            ))}
                          </ul>
                        </details>
                      ) : (
                        c.source
                      )}
                    </td>
                    <td className="text-right">{num(c.sessions)}</td>
                    <td className="text-right">{num(c.newUsers)}</td>
                    <td className="text-right">{num(c.verifiedVisits)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-ink-3">No channel data for this week yet.</p>
        )}
      </section>

      <section aria-labelledby="fn-h" className="panel space-y-6 p-4 sm:p-5">
        <h2 id="fn-h" className="section-title">Funnels</h2>
        <Funnel
          title="Deals"
          steps={[
            ["Sessions", d.funnels?.deal?.sessions],
            ["Pulse or business", d.funnels?.deal?.discover],
            ["Claim tap", d.funnels?.deal?.claimTap],
            ["Claims", d.funnels?.deal?.claims],
            ["Redeemed", d.funnels?.deal?.redeemed],
          ]}
        />
        <Funnel
          title="Play"
          steps={[
            ["Sessions", d.funnels?.play?.sessions],
            ["Opened Play", d.funnels?.play?.play],
            ["Picked a slot", d.funnels?.play?.bookStart],
            ["Booked", d.funnels?.play?.bookings],
            ["Played", d.funnels?.play?.played],
          ]}
        />
        <Funnel
          title="Merchants"
          steps={[
            ["Opened /list", d.funnels?.merchant?.listViews],
            ["Started", d.funnels?.merchant?.listStart],
            ["Submitted", d.funnels?.merchant?.submitted],
            ["Approved", d.funnels?.merchant?.approved],
          ]}
        />
      </section>
    </div>
  );
}
