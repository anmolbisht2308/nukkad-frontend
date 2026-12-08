"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { whenIST } from "@/lib/format";
import { SPORT_META, type Game, type Sport, type VenueCard } from "@/lib/play";
import { rupees } from "@/lib/pay";
import { useAuth } from "../Auth";
import { toast } from "@/components/ui/Toast";
import { WhatsAppShare } from "@/components/ui/Share";
import { Icon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, ErrorState, Meta, PageHeader, SectionHeader } from "@/components/ui/Primitives";

const FILTERS: (Sport | "all")[] = ["all", "cricket", "football", "pickleball", "badminton"];
const SKILL: Record<Game["skill"], string> = { any: "All levels", beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

/** "4.6" with a star, or "New" for a venue nobody has rated yet. */
function Rating({ r }: { r: { avg: number; count: number } }) {
  if (!r.count) return <span className="text-sm text-ink-3">New</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-ink-2" aria-label={`Rated ${r.avg.toFixed(1)} out of 5`}>
      <Icon name="star" size={14} fill="currentColor" className="text-accent" />
      <span className="tabular-nums">{r.avg.toFixed(1)}</span>
    </span>
  );
}

function VenueItem({ v }: { v: VenueCard }) {
  return (
    <li>
      <Link href={`/play/${v.slug}`} className="panel flex h-full flex-col gap-3 p-4 transition-colors hover:border-line-strong hover:bg-subtle/40">
        <div className="flex items-start gap-3">
          <BizAvatar b={v} size={48} />
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug text-ink">{v.name}</p>
            <Meta icon="pin" className="mt-0.5">{v.area}</Meta>
          </div>
          <Rating r={v.rating} />
        </div>
        <p className="text-sm text-ink-2">{v.sports.map((s) => SPORT_META[s].label).join(" · ")}</p>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-3 text-sm">
          <span className="text-ink-2">
            from <span className="font-semibold tabular-nums text-ink">{rupees(v.fromPrice)}</span>/hr
          </span>
          <span className="text-ink-3">
            {v.courts.length} {v.courts.length === 1 ? "court" : "courts"}
          </span>
        </div>
      </Link>
    </li>
  );
}

function GameRow({ g, onChange }: { g: Game; onChange: () => void }) {
  const { withLogin } = useAuth();
  const [busy, setBusy] = useState(false);
  const toggle = () =>
    withLogin(async () => {
      setBusy(true);
      try {
        const r = await api<{ joined?: boolean }>(`/api/play/games/${g._id}/join`, { method: "POST" });
        if (r?.joined === false) toast.info("You left the game", { description: `${SPORT_META[g.sport].label} at ${g.business.name}` });
        else toast.success("You're in the game!", { emoji: "🙌", description: "The host has been notified. Pay your share at the venue.", celebrate: true });
        onChange();
      } catch (e) {
        toast.error(e);
      } finally {
        setBusy(false);
      }
    }, "join");
  const full = g.spotsLeft === 0;

  return (
    <li id={`game-${g._id}`} className="flex scroll-mt-24 flex-col gap-3 border-b border-line py-4 last:border-b-0 target:bg-accent-soft sm:flex-row sm:items-center sm:gap-4">
      <div className="flex min-w-0 flex-1 gap-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-md bg-subtle text-xl">
          {SPORT_META[g.sport].emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-accent-ink">{whenIST(g.startsAt)}</p>
          <p className="font-semibold leading-snug text-ink">
            {SPORT_META[g.sport].label} at {g.business.name}
          </p>
          <p className="mt-0.5 text-sm text-ink-2">
            {g.court.name} · {SKILL[g.skill]} · {g.pricePerHead ? <span className="tabular-nums">{rupees(g.pricePerHead)}/head</span> : "Free"} · hosted by {g.host.name ?? "a player"}
          </p>
          {g.note && <p className="mt-1 text-sm text-ink-3">“{g.note}”</p>}
          <div className="mt-2 flex items-center gap-2">
            <span className="flex gap-1" aria-hidden>
              {Array.from({ length: g.spots }, (_, k) => (
                <span key={k} className={`size-2 rounded-full ${k < g.playerCount ? "bg-ink" : "border border-line-strong"}`} />
              ))}
            </span>
            <span className={`text-xs font-medium ${full ? "text-ink-3" : "text-success"}`}>
              {full ? "Full" : `${g.spotsLeft} spot${g.spotsLeft > 1 ? "s" : ""} left`} · {g.playerCount}/{g.spots} joined
            </span>
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pl-14 sm:pl-0">
        {!full && (
          <WhatsAppShare
            what="game"
            path={`/play#game-${g._id}`}
            label="Share this game on WhatsApp"
            text={`Need ${g.spotsLeft} more for ${SPORT_META[g.sport].label.toLowerCase()} at ${g.business.name}, ${whenIST(g.startsAt)}. ${g.pricePerHead ? `${rupees(g.pricePerHead)}/head.` : "Free."} Join on Nukkad:`}
          />
        )}
        {g.isHost ? (
          <span className="badge">Your game</span>
        ) : g.joined ? (
          <>
            <span className="badge-success">
              <Icon name="check" size={12} />
              You&apos;re in
            </span>
            <button disabled={busy} onClick={toggle} className="btn-secondary">
              Leave
            </button>
          </>
        ) : full ? (
          <span className="badge">Full</span>
        ) : (
          <button disabled={busy} onClick={toggle} className="btn-primary min-w-24">
            {busy ? "Joining…" : "Join"}
          </button>
        )}
      </div>
    </li>
  );
}

export default function PlayHome() {
  const { user } = useAuth();
  const [sport, setSport] = useState<Sport | "all">("all");
  const [venues, setVenues] = useState<{ key: string; items: VenueCard[] | null; error?: boolean } | null>(null);
  const [games, setGames] = useState<Game[] | null>(null);
  const [tick, setTick] = useState(0);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const q = sport === "all" ? "" : `?sport=${sport}`;
    api<{ items: VenueCard[] }>(`/api/play/venues${q}`, { auth: false })
      .then((r) => setVenues({ key: `${sport}:${retry}`, items: r.items }))
      .catch(() => setVenues({ key: `${sport}:${retry}`, items: null, error: true }));
  }, [sport, retry]);

  useEffect(() => {
    const q = sport === "all" ? "" : `?sport=${sport}`;
    api<{ items: Game[] }>(`/api/play/games${q}`)
      .then((r) => setGames(r.items))
      .catch(() => setGames([]));
  }, [sport, tick, user]);

  // a shared game link (/play#game-<id>) scrolls to that game once the list has loaded
  const gameCount = games?.length ?? 0;
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (gameCount && id.startsWith("game-")) document.getElementById(id)?.scrollIntoView({ block: "center" });
  }, [gameCount]);

  const current = venues?.key === `${sport}:${retry}` ? venues : null;
  const list = current?.items ?? null;
  const sportLabel = sport === "all" ? "" : SPORT_META[sport].label.toLowerCase();

  return (
    <main className="page">
      <PageHeader
        title="Book a turf or court"
        description={`See free slots at ${BRAND.city}'s venues, split the cost with friends or join an open game.`}
        actions={
          <Link href="/bookings" className="btn-secondary w-full sm:w-auto">
            <Icon name="calendar" size={16} />
            My bookings
          </Link>
        }
      />

      <div role="group" aria-label="Filter by sport" className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {FILTERS.map((f) => (
          <button key={f} type="button" aria-pressed={sport === f} onClick={() => setSport(f)} className="chip min-h-10 shrink-0 px-3.5">
            {f === "all" ? "All sports" : SPORT_META[f].label}
          </button>
        ))}
      </div>

      <section aria-labelledby="venues-h" className="mt-8">
        <SectionHeader id="venues-h" title="Venues" description={list ? `${list.length} ${list.length === 1 ? "venue" : "venues"}${sportLabel ? ` for ${sportLabel}` : ""}` : "Loading venues…"} />
        {current?.error ? (
          <ErrorState message="Couldn't load venues." onRetry={() => setRetry((r) => r + 1)} />
        ) : list && list.length === 0 ? (
          <EmptyState icon="search" title="No venues for this sport yet" body="Try another sport, or check back soon." action={<button onClick={() => setSport("all")} className="btn-secondary">Show all sports</button>} />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {!list &&
              [0, 1, 2].map((k) => (
                <li key={k} className="panel flex flex-col gap-3 p-4" aria-hidden>
                  <div className="flex gap-3">
                    <div className="skeleton size-12 shrink-0" />
                    <div className="flex-1 space-y-2 pt-1">
                      <div className="skeleton h-4 w-3/4" />
                      <div className="skeleton h-3 w-1/3" />
                    </div>
                  </div>
                  <div className="skeleton h-3 w-1/2" />
                  <div className="skeleton mt-2 h-4 w-full" />
                </li>
              ))}
            {list?.map((v) => <VenueItem key={v._id} v={v} />)}
          </ul>
        )}
      </section>

      <section aria-labelledby="games-h" className="mt-10">
        <SectionHeader
          id="games-h"
          title="Open games"
          description="Short of players? Join a game someone already booked."
          action={
            <Link href="/bookings" className="link inline-flex min-h-10 items-center text-sm">
              Host one
            </Link>
          }
        />
        {!games ? (
          <ul className="panel px-4" aria-hidden>
            {[0, 1].map((k) => (
              <li key={k} className="flex gap-3 border-b border-line py-4 last:border-b-0">
                <div className="skeleton size-11 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="skeleton h-3 w-24" />
                  <div className="skeleton h-4 w-2/3" />
                  <div className="skeleton h-3 w-1/2" />
                </div>
              </li>
            ))}
          </ul>
        ) : games.length === 0 ? (
          <EmptyState icon="users" title="No open games right now" body="Book a slot, then post it as an open game from My bookings to find players." action={<Link href="/bookings" className="btn-secondary">Go to my bookings</Link>} />
        ) : (
          <ul className="panel px-4">
            {games.map((g) => (
              <GameRow key={g._id} g={g} onChange={() => setTick((t) => t + 1)} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
