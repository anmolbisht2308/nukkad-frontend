"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { BRAND } from "@/lib/brand";
import { whenIST } from "@/lib/format";
import { statusLabel, type Tournament, type TournamentStatus } from "@/lib/host";
import { rupees } from "@/lib/pay";
import { BizAvatar, EmptyState, ErrorState, PageHeader, Segmented } from "@/components/ui/Primitives";
import { Icon } from "@/components/ui/Icon";

const tabs: TournamentStatus[] = ["registration", "live", "completed"];

/** Thin "how full is it" bar + "5/6 teams". */
export function TeamsProgress({ count, max, className = "" }: { count: number; max: number; className?: string }) {
  const pct = max ? Math.min(100, (count / max) * 100) : 0;
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <span aria-hidden className="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-subtle">
        <span className="block h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
      </span>
      <span className="whitespace-nowrap tabular-nums">
        {count}/{max} teams
      </span>
    </span>
  );
}

function Row({ t }: { t: Tournament }) {
  const venue = t.venueName ?? t.venue?.name ?? t.area ?? BRAND.city;
  return (
    <li className="border-b border-line last:border-b-0">
      <Link href={`/tournaments/${t.slug}`} className="group -mx-2 flex gap-3 rounded-md px-2 py-4 transition-colors hover:bg-subtle sm:gap-4">
        <BizAvatar b={t} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="font-semibold text-ink group-hover:underline group-hover:underline-offset-4">
              {t.status === "live" && <span className="live-dot mr-2 align-middle" aria-hidden />}
              {t.title}
            </p>
            <p className="shrink-0 text-right">
              <span className="block font-semibold tabular-nums text-ink">{t.entryFee ? rupees(t.entryFee) : "Free"}</span>
              <span className="block text-xs text-ink-3">entry</span>
            </p>
          </div>
          <p className="mt-0.5 text-sm text-ink-2">
            {whenIST(t.startsAt)} · {venue}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-3">
            <TeamsProgress count={t.teamsCount} max={t.maxTeams} />
            <span className="capitalize">
              {t.sport} · {t.format}
            </span>
            {t.prizes[0] && (
              <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-2">
                <Icon name="trophy" size={15} className="text-ink-3" />
                {t.prizes[0]}
              </span>
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}

function SkeletonRows() {
  return (
    <ul aria-hidden className="mt-4">
      {[0, 1, 2, 3].map((i) => (
        <li key={i} className="flex gap-4 border-b border-line py-4 last:border-b-0">
          <span className="skeleton size-12 shrink-0" />
          <span className="flex-1 space-y-2">
            <span className="skeleton block h-4 w-2/3" />
            <span className="skeleton block h-3.5 w-1/2" />
            <span className="skeleton block h-3 w-1/3" />
          </span>
        </li>
      ))}
    </ul>
  );
}

const emptyCopy: Record<TournamentStatus, { title: string; body: string }> = {
  registration: { title: "No open registrations", body: "New cups and leagues show up here as soon as organisers open sign-ups." },
  live: { title: "Nothing live right now", body: "Matches in progress show live scores here." },
  completed: { title: "No results yet", body: "Finished tournaments and their champions are listed here." },
};

export default function TournamentList() {
  const [tab, setTab] = useState<TournamentStatus>("registration");
  const [items, setItems] = useState<Tournament[] | null>(null);
  const [err, setErr] = useState(false);

  const [tick, setTick] = useState(0);
  const load = () => {
    setErr(false);
    setTick((x) => x + 1);
  };

  useEffect(() => {
    api<{ items: Tournament[] }>("/api/host/tournaments", { auth: false })
      .then((r) => {
        setItems(r.items);
        // open on the most interesting tab that has something in it
        const firstNonEmpty = (["live", "registration", "completed"] as const).find((s) => r.items.some((t) => t.status === s));
        if (firstNonEmpty) setTab(firstNonEmpty);
      })
      .catch(() => setErr(true));
  }, [tick]);

  const shown = items?.filter((t) => t.status === tab) ?? [];
  const count = (s: TournamentStatus) => items?.filter((t) => t.status === s).length ?? 0;
  const other = tabs.find((s) => s !== tab && count(s) > 0);

  return (
    <main className="page">
      <PageHeader
        eyebrow={`Compete in ${BRAND.city}`}
        title="Tournaments"
        description="Box cricket cups, pickleball leagues and Sunday football. Register your team and follow live scores."
      />

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Segmented
          label="Tournament status"
          value={tab}
          onChange={setTab}
          options={tabs.map((s) => ({
            value: s,
            label: (
              <>
                {s === "live" && count("live") > 0 && <span className="live-dot" aria-hidden />}
                {statusLabel[s]}
              </>
            ),
            count: items ? count(s) : undefined,
          }))}
        />
        <Link href="/host" className="link inline-flex items-center gap-1 text-sm">
          Organising one? Open the console
          <Icon name="arrowRight" size={15} />
        </Link>
      </div>

      <section aria-label={`${statusLabel[tab]} tournaments`} className="mt-4 max-w-4xl">
        {err ? (
          <div className="mt-4">
            <ErrorState message="Couldn't load tournaments." onRetry={load} />
          </div>
        ) : !items ? (
          <SkeletonRows />
        ) : shown.length === 0 ? (
          <EmptyState
            className="mt-4"
            icon="trophy"
            title={emptyCopy[tab].title}
            body={emptyCopy[tab].body}
            action={
              other ? (
                <button type="button" onClick={() => setTab(other)} className="btn-secondary">
                  See {statusLabel[other].toLowerCase()} ({count(other)})
                </button>
              ) : (
                <Link href="/host" className="btn-secondary">
                  Host a tournament
                </Link>
              )
            }
          />
        ) : (
          <ul>
            {shown.map((t) => (
              <Row key={t._id} t={t} />
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
