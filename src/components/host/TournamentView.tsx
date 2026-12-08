"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { api } from "@/lib/api";
import { whenIST, timeIST } from "@/lib/format";
import { roundName, statusLabel, type Match, type TournamentDetail, type TournamentStatus } from "@/lib/host";
import { PAYMENTS_LIVE, rupees } from "@/lib/pay";
import { ShareButtons } from "@/components/ui/Share";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, Meta } from "@/components/ui/Primitives";
import { useAuth } from "../Auth";
import { Bracket } from "./Bracket";
import { LeagueTable } from "./LeagueTable";
import { RegisterSheet } from "./RegisterSheet";

export function StatusBadge({ status }: { status: TournamentStatus }) {
  if (status === "live")
    return (
      <span className="badge-success">
        <span className="live-dot" aria-hidden /> Live
      </span>
    );
  return <span className={status === "registration" ? "badge-accent" : "badge"}>{statusLabel[status]}</span>;
}

/** Number that slides when the score changes (feedback, not decoration). */
function Score({ v }: { v: number }) {
  return (
    <span className="relative inline-block overflow-hidden align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={v} className="inline-block" initial={{ y: "-100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ duration: 0.2 }}>
          {v}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The scoreboard: the one high-contrast element on the page. */
function LiveCard({ m, title }: { m: Match; title: string }) {
  return (
    <div className="rounded-lg bg-ink p-4 text-cream sm:p-5" aria-live="polite">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-1.5 font-semibold text-live">
          <span className="live-dot" aria-hidden /> Live
        </span>
        <span className="text-cream/80">· {title}</span>
        {m.court && <span className="text-cream/80">· {m.court}</span>}
      </p>
      {/* phones: one team per line, score on the right; wider: home – score – away */}
      <div className="mt-3 space-y-1.5 sm:hidden">
        {[
          [m.teamA?.name, m.scoreA],
          [m.teamB?.name, m.scoreB],
        ].map(([name, s], i) => (
          <p key={i} className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 text-lg font-semibold leading-snug [overflow-wrap:anywhere]">{name ?? "TBD"}</span>
            <span className="shrink-0 text-2xl font-semibold tabular-nums">
              <Score v={Number(s ?? 0)} />
            </span>
          </p>
        ))}
      </div>
      <div className="mt-3 hidden grid-cols-[1fr_auto_1fr] items-center gap-4 sm:grid">
        <p className="text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{m.teamA?.name ?? "TBD"}</p>
        <p className="text-3xl font-semibold tabular-nums">
          <Score v={m.scoreA ?? 0} /> <span className="text-cream/60">–</span> <Score v={m.scoreB ?? 0} />
        </p>
        <p className="text-right text-xl font-semibold leading-snug [overflow-wrap:anywhere]">{m.teamB?.name ?? "TBD"}</p>
      </div>
    </div>
  );
}

function TeamLine({ name, score, win, lost, showScore }: { name: string; score?: number | null; win: boolean; lost: boolean; showScore: boolean }) {
  return (
    <p className="flex items-baseline justify-between gap-3">
      <span className={`min-w-0 leading-snug [overflow-wrap:anywhere] ${win ? "font-semibold text-ink" : lost ? "text-ink-3" : "text-ink"}`}>
        {name}
        {win && (
          <>
            <Icon name="check" size={14} className="ml-1 inline align-[-2px] text-success" />
            <span className="sr-only"> (winner)</span>
          </>
        )}
      </span>
      {showScore && <span className={`shrink-0 tabular-nums ${win ? "font-semibold text-ink" : "text-ink-2"}`}>{score ?? 0}</span>}
    </p>
  );
}

function FixtureRow({ m }: { m: Match }) {
  const winA = !!m.winner && m.winner._id === m.teamA?._id;
  const winB = !!m.winner && m.winner._id === m.teamB?._id;
  const scored = m.status !== "scheduled";
  return (
    <li className="flex items-center gap-3 px-4 py-3 sm:gap-4">
      <div className="w-16 shrink-0 text-xs leading-5 text-ink-3">
        {m.startsAt && <p className="tabular-nums">{timeIST(m.startsAt)}</p>}
        {m.court && <p>{m.court}</p>}
      </div>
      <div className="min-w-0 flex-1 space-y-1 text-sm">
        <TeamLine name={m.teamA?.name ?? "TBD"} score={m.scoreA} win={winA} lost={winB} showScore={scored} />
        <TeamLine name={m.teamB?.name ?? (m.bye ? "Bye" : "TBD")} score={m.scoreB} win={winB} lost={winA} showScore={scored} />
      </div>
      <div className="w-14 shrink-0 text-right">
        {m.status === "live" ? (
          <span className="badge-success">
            <span className="live-dot" aria-hidden /> Live
          </span>
        ) : m.status === "done" ? (
          <span className="badge">Final</span>
        ) : (
          <span className="text-xs text-ink-3">Upcoming</span>
        )}
      </div>
    </li>
  );
}

function Section({ title, id, children, action }: { title: ReactNode; id: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <div className="mb-3 flex items-end justify-between gap-3">
        <h2 id={id} className="section-title">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export default function TournamentView({ initial }: { initial: TournamentDetail }) {
  const { user, withLogin } = useAuth();
  const [fresh, setFresh] = useState<TournamentDetail | null>(null);
  const [open, setOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const data = fresh ?? initial;
  const { tournament: t, teams, matches, rounds, standings } = data;
  const slug = initial.tournament.slug;

  // refetch with auth (myTeam / organiser) and keep live scores fresh
  useEffect(() => {
    let alive = true;
    const load = () => api<TournamentDetail>(`/api/host/tournaments/${slug}`).then((d) => alive && setFresh(d)).catch(() => {});
    load();
    // live scores every 10 s, but only while someone is looking at the tab
    const id = t.status === "live" ? setInterval(() => !document.hidden && load(), 10_000) : undefined;
    return () => {
      alive = false;
      if (id) clearInterval(id);
    };
  }, [slug, user, tick, t.status]);

  const live = matches.filter((m) => m.status === "live");
  const champion = t.champion ? teams.find((x) => x._id === t.champion) : null;
  const full = t.teamsCount >= t.maxTeams;
  const pct = Math.min(100, (t.teamsCount / t.maxTeams) * 100);
  const spotsLeft = Math.max(0, t.maxTeams - t.teamsCount);
  const byRound = Array.from({ length: rounds }, (_, i) => matches.filter((m) => m.round === i + 1 && !m.bye));
  const venue = t.venueName ?? t.venue?.name;
  // without live payments, paid entries are taken by the organiser, not online
  const paidOffline = t.entryFee > 0 && !PAYMENTS_LIVE;
  const regOpen = t.status === "registration" && t.registrationOpen !== false;
  const canRegister = !data.myTeam?.paid && regOpen && !full && !paidOffline;
  const register = () => withLogin(() => setOpen(true));

  const regNote = data.myTeam?.paid ? (
    <p className="flex items-center gap-2 rounded-md bg-success-soft px-3 py-2.5 text-sm font-medium text-success">
      <Icon name="check" size={16} />
      {data.myTeam.name} is registered
    </p>
  ) : regOpen && !full && paidOffline ? (
    <p className="rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">
      <span className="font-semibold text-ink">Entry {rupees(t.entryFee)}, paid to the organiser.</span> Online registration for paid tournaments opens soon. Share this page with your team so you&apos;re ready.
    </p>
  ) : !canRegister ? (
    <p className="rounded-md bg-subtle px-3 py-2.5 text-sm font-medium text-ink-2">{regOpen ? "All spots taken" : "Registrations closed"}</p>
  ) : null;

  const organiserLink = data.isOrganizer && (
    <Link href="/host" className="link inline-flex items-center gap-1 text-sm">
      Manage in organiser console <Icon name="arrowRight" size={15} />
    </Link>
  );

  return (
    <main className={`page ${canRegister ? "pb-[calc(10rem+env(safe-area-inset-bottom))] md:pb-16" : ""}`}>
      <nav aria-label="Breadcrumb" className="mb-3">
        <Link href="/tournaments" className="inline-flex min-h-8 items-center gap-1 text-sm font-medium text-ink-2 hover:text-ink">
          <Icon name="chevronLeft" size={16} /> Tournaments
        </Link>
      </nav>

      <section aria-labelledby="t-title" className="border-b border-line pb-6">
        <div className="flex gap-4">
          <span aria-hidden className="hidden size-16 shrink-0 place-items-center rounded-lg text-3xl sm:grid" style={{ background: `${t.theme.from}1f` }}>
            {t.emoji}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={t.status} />
              <span className="badge capitalize">
                <span aria-hidden className="sm:hidden">
                  {t.emoji}
                </span>
                {t.sport} · {t.format}
              </span>
            </div>
            <h1 id="t-title" className="page-title mt-2">
              {t.title}
            </h1>
            <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
              <Meta icon="calendar">{whenIST(t.startsAt)}</Meta>
              {venue && (
                <Meta icon="pin">
                  {t.venue?.slug ? (
                    <Link href={`/play/${t.venue.slug}`} className="hover:underline">
                      {venue}
                    </Link>
                  ) : (
                    venue
                  )}
                </Meta>
              )}
              {t.prizes[0] && <Meta icon="trophy">{t.prizes[0]}</Meta>}
            </div>
          </div>
        </div>

        {/* phones: the key facts as one strip (the aside panel takes over from md up) */}
        <div className="mt-5 md:hidden">
          <dl className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line bg-surface">
            <div className="px-3 py-2.5">
              <dt className="text-xs text-ink-3">Entry</dt>
              <dd className="font-semibold tabular-nums text-ink">{t.entryFee ? rupees(t.entryFee) : "Free"}</dd>
            </div>
            <div className="px-3 py-2.5">
              <dt className="text-xs text-ink-3">Teams</dt>
              <dd className="font-semibold tabular-nums text-ink">
                {t.teamsCount}/{t.maxTeams}
              </dd>
            </div>
            <div className="px-3 py-2.5">
              <dt className="text-xs text-ink-3">Per side</dt>
              <dd className="font-semibold tabular-nums text-ink">{t.teamSize}</dd>
            </div>
          </dl>
          {(regNote || organiserLink) && (
            <div className="mt-3 space-y-2">
              {regNote}
              {organiserLink}
            </div>
          )}
        </div>
      </section>

      <div className="mt-6 grid gap-10 md:grid-cols-[minmax(0,1fr)_18rem] lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-12">
        <div className="min-w-0 space-y-10">
          {champion && (
            <div className="flex items-center gap-4 rounded-lg border border-accent/40 bg-accent-soft px-4 py-4 sm:px-5">
              <span className="grid size-10 shrink-0 place-items-center rounded-md bg-surface text-accent-ink">
                <Icon name="trophy" size={20} />
              </span>
              <div className="min-w-0">
                <p className="text-sm text-ink-2">Champions</p>
                <p className="text-xl font-semibold leading-snug text-ink">{champion.name}</p>
              </div>
            </div>
          )}

          {live.length > 0 && (
            <section aria-label="Live now" className="space-y-3">
              {live.map((m) => (
                <LiveCard key={m._id} m={m} title={roundName(m.round, rounds, t.format)} />
              ))}
            </section>
          )}

          {t.format === "league" && standings && (
            <Section id="t-table" title="Points table">
              <LeagueTable rows={standings} />
            </Section>
          )}

          {t.format === "knockout" && (
            <Section id="t-bracket" title="Bracket">
              <Bracket matches={matches} rounds={rounds} />
            </Section>
          )}

          {matches.length > 0 && (
            <Section id="t-fixtures" title="Fixtures & results">
              <div className="space-y-6">
                {byRound.map((ms, i) =>
                  ms.length ? (
                    <div key={i}>
                      <h3 className="mb-2 text-sm font-medium text-ink-2">
                        {roundName(i + 1, rounds, t.format)}
                        {ms[0].startsAt && <span className="font-normal text-ink-3"> · {whenIST(ms[0].startsAt)}</span>}
                      </h3>
                      <ul className="panel divide-y divide-line">
                        {ms.map((m) => (
                          <FixtureRow key={m._id} m={m} />
                        ))}
                      </ul>
                    </div>
                  ) : null
                )}
              </div>
            </Section>
          )}

          <Section id="t-teams" title={<>Teams <span className="font-normal tabular-nums text-ink-3">{teams.length}</span></>}>
            {teams.length === 0 ? (
              <EmptyState
                icon="users"
                title="No teams yet"
                body={canRegister ? "Be the first to register your team." : "Teams appear here once they register."}
                action={
                  canRegister ? (
                    <button type="button" onClick={register} className="btn-secondary hidden md:inline-flex">
                      Register a team
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <ul className="grid gap-x-8 border-t border-line sm:grid-cols-2">
                {teams.map((tm) => (
                  <li key={tm._id} className="border-b border-line py-3">
                    <p className="font-semibold leading-snug text-ink">
                      {tm.name}
                      {data.myTeam?._id === tm._id && <span className="badge-accent ml-2 align-[1px]">Your team</span>}
                    </p>
                    <p className="mt-0.5 line-clamp-2 text-sm text-ink-3">{tm.players.map((p) => p.name).join(", ")}</p>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          {t.rules && (
            <Section id="t-rules" title="Rules">
              <p className="max-w-prose whitespace-pre-line leading-relaxed text-ink-2">{t.rules}</p>
            </Section>
          )}
        </div>

        <aside className="space-y-8 md:sticky md:top-20 md:self-start" aria-label="Tournament details">
          <div className="panel hidden p-5 md:block">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="stat-label">Entry per team</p>
                <p className="stat-value">{t.entryFee ? rupees(t.entryFee) : "Free"}</p>
              </div>
              <p className="text-right text-sm text-ink-2">
                {t.teamSize} per side
                <br />
                <span className="capitalize">{t.format}</span>
              </p>
            </div>
            <div className="mt-4">
              <div className="flex justify-between text-sm text-ink-2">
                <span className="tabular-nums">
                  {t.teamsCount}/{t.maxTeams} teams
                </span>
                <span>{full ? "Full" : `${spotsLeft} spots left`}</span>
              </div>
              <div aria-hidden className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
                <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <div className="mt-5 space-y-3">
              {canRegister ? (
                <button type="button" onClick={register} className="btn-primary btn-lg w-full">
                  Register your team
                </button>
              ) : (
                regNote
              )}
              {organiserLink && <div className="text-center">{organiserLink}</div>}
            </div>
          </div>

          {t.prizes.length > 0 && (
            <section aria-labelledby="t-prizes">
              <h2 id="t-prizes" className="section-title mb-2">
                Prizes
              </h2>
              <ol className="divide-y divide-line border-y border-line">
                {t.prizes.map((p, i) => (
                  <li key={i} className="flex items-baseline gap-3 py-2.5 text-sm">
                    <span className="w-8 shrink-0 text-xs font-medium text-ink-3">{["1st", "2nd", "3rd"][i] ?? `${i + 1}th`}</span>
                    <span className="text-ink">{p}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section aria-labelledby="t-share">
            <h2 id="t-share" className="section-title mb-2">
              Share
            </h2>
            <ShareButtons
              what="tournament"
              path={`/tournaments/${t.slug}`}
              text={t.status === "registration" ? `${t.title}: team registration is open on Nukkad (${t.teamsCount}/${t.maxTeams} teams).` : t.status === "live" ? `${t.title} is live. Follow the scores on Nukkad:` : `${t.title}: results on Nukkad.`}
            />
          </section>
        </aside>
      </div>

      {/* phones: registration always within reach, above the tab bar */}
      {canRegister && (
        <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-md md:hidden">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold tabular-nums text-ink">{t.entryFee ? `${rupees(t.entryFee)} entry` : "Free entry"}</p>
              <p className="text-xs text-ink-3">{spotsLeft} spots left</p>
            </div>
            <button type="button" onClick={register} className="btn-primary shrink-0">
              Register your team
            </button>
          </div>
        </div>
      )}

      <RegisterSheet
        t={t}
        open={open}
        onClose={() => setOpen(false)}
        onDone={() => {
          setOpen(false);
          setTick((x) => x + 1);
        }}
      />
    </main>
  );
}
