"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { api, type Business, type Event } from "@/lib/api";
import { whenIST } from "@/lib/format";
import { roundName, SPORTS, sportEmoji, statusLabel, type Match, type Tournament, type TournamentDetail, type TournamentStatus } from "@/lib/host";
import { useAuth } from "../Auth";
import { toast } from "@/components/ui/Toast";
import { ShareButtons } from "@/components/ui/Share";
import { rupees } from "@/lib/pay";
import { Icon } from "@/components/ui/Icon";
import { BizAvatar, EmptyState, ErrorState, PageHeader } from "@/components/ui/Primitives";
import { StatusBadge } from "./TournamentView";

/** Big − [n] + control: thumbs-friendly score entry. */
function Stepper({ v, set, label }: { v: number; set: (n: number) => void; label: string }) {
  return (
    <div className="flex shrink-0 items-center overflow-hidden rounded-md border border-line-strong bg-surface focus-within:border-ink focus-within:shadow-[0_0_0_3px_rgba(255,122,26,0.22)]">
      <button type="button" onClick={() => set(Math.max(0, v - 1))} className="grid size-11 place-items-center text-ink-2 transition-colors hover:bg-subtle hover:text-ink" aria-label={`${label}: minus one`}>
        <Icon name="minus" size={18} />
      </button>
      <input
        aria-label={label}
        value={v}
        onChange={(e) => set(Math.max(0, Number(e.target.value.replace(/\D/g, "")) || 0))}
        inputMode="numeric"
        className="h-11 w-12 border-x border-line bg-transparent text-center text-lg font-semibold tabular-nums text-ink outline-none"
      />
      <button type="button" onClick={() => set(v + 1)} className="grid size-11 place-items-center text-ink-2 transition-colors hover:bg-subtle hover:text-ink" aria-label={`${label}: plus one`}>
        <Icon name="plus" size={18} />
      </button>
    </div>
  );
}

/** Score entry for one match. Keyed by its saved state, so it resets after each save. */
function ScoreRow({ m, onSaved }: { m: Match; onSaved: () => void }) {
  const [a, setA] = useState(m.scoreA ?? 0);
  const [b, setB] = useState(m.scoreB ?? 0);
  const [busy, setBusy] = useState(false);
  const save = async (status: Match["status"]) => {
    setBusy(true);
    try {
      await api(`/api/host/matches/${m._id}/score`, { body: { scoreA: a, scoreB: b, status } });
      onSaved();
    } catch (e) {
      toast.error(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <li className="border-b border-line py-4">
      <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
        {m.status === "live" ? (
          <span className="badge-success">
            <span className="live-dot" aria-hidden /> Live
          </span>
        ) : m.status === "done" ? (
          <span className="badge">
            <Icon name="check" size={12} /> Final · {m.winner?.name ?? "draw"}
          </span>
        ) : (
          <span className="badge">Scheduled</span>
        )}
        {m.court && <span className="text-ink-3">{m.court}</span>}
      </div>
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 font-medium leading-snug text-ink [overflow-wrap:anywhere]">{m.teamA?.name}</span>
          <Stepper v={a} set={setA} label={`${m.teamA?.name ?? "Team A"} score`} />
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="min-w-0 font-medium leading-snug text-ink [overflow-wrap:anywhere]">{m.teamB?.name}</span>
          <Stepper v={b} set={setB} label={`${m.teamB?.name ?? "Team B"} score`} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:justify-end">
        <button type="button" disabled={busy} onClick={() => save("live")} className="btn-secondary">
          <span className="live-dot" aria-hidden /> Save as live
        </button>
        <button type="button" disabled={busy} onClick={() => save("done")} className="btn-primary">
          Save final
        </button>
      </div>
    </li>
  );
}

function FormGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-5 first:border-t-0 first:pt-0">
      <legend className="float-left mb-3 w-full text-sm font-semibold text-ink">{title}</legend>
      <div className="clear-both grid gap-4 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

function CreateTournament({ onCreated }: { onCreated: (slug: string) => void }) {
  const [venues, setVenues] = useState<Business[]>([]);
  const [f, setF] = useState({ title: "", sport: "cricket", format: "knockout", startsAt: "", entryFee: 500, teamSize: 6, maxTeams: 8, prizes: "", rules: "", venueId: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api<{ items: Business[] }>("/api/businesses?kind=sports_venue", { auth: false }).then((r) => setVenues(r.items)).catch(() => {});
  }, []);
  const set = (p: Partial<typeof f>) => setF((x) => ({ ...x, ...p }));
  return (
    <form
      className="space-y-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const r = await api<{ tournament: Tournament }>("/api/host/tournaments", {
            body: {
              title: f.title,
              sport: f.sport,
              format: f.format,
              startsAt: new Date(f.startsAt).toISOString(),
              entryFee: f.entryFee,
              teamSize: f.teamSize,
              maxTeams: f.maxTeams,
              prizes: f.prizes.split(",").map((s) => s.trim()).filter(Boolean),
              rules: f.rules || undefined,
              venueId: f.venueId || undefined,
            },
          });
          set({ title: "", prizes: "", rules: "" });
          onCreated(r.tournament.slug);
          toast.success("Tournament created", { emoji: "🏆", description: "Registrations are open.", celebrate: true });
        } catch (x) {
          toast.error(x);
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormGroup title="Basics">
        <div className="sm:col-span-2">
          <label htmlFor="ct-title" className="label">
            Tournament name
          </label>
          <input id="ct-title" required minLength={3} value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Tournament name, e.g. Winter Box Cricket Cup" className="input" />
        </div>
        <div>
          <label htmlFor="ct-sport" className="label">
            Sport
          </label>
          <select id="ct-sport" value={f.sport} onChange={(e) => set({ sport: e.target.value })} className="input">
            {SPORTS.map((s) => (
              <option key={s} value={s}>
                {sportEmoji[s]} {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ct-format" className="label">
            Format
          </label>
          <select id="ct-format" value={f.format} onChange={(e) => set({ format: e.target.value })} className="input">
            <option value="knockout">Knockout (bracket)</option>
            <option value="league">League (round robin)</option>
          </select>
        </div>
      </FormGroup>

      <FormGroup title="When and where">
        <div>
          <label htmlFor="ct-start" className="label">
            Starts
          </label>
          <input
            id="ct-start"
            required
            type="datetime-local"
            // earliest pickable start is "now" in the browser's local time; set on focus so prerendering stays static
            onFocus={(e) => (e.currentTarget.min = new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 16))}
            value={f.startsAt}
            onChange={(e) => set({ startsAt: e.target.value })}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="ct-venue" className="label">
            Venue
          </label>
          <select id="ct-venue" value={f.venueId} onChange={(e) => set({ venueId: e.target.value })} className="input">
            <option value="">Other / not listed</option>
            {venues.map((v) => (
              <option key={v._id} value={v._id}>
                {v.emoji} {v.name}
              </option>
            ))}
          </select>
        </div>
      </FormGroup>

      <FormGroup title="Teams and entry">
        <div>
          <label htmlFor="ct-fee" className="label">
            Entry fee per team (₹)
          </label>
          <input id="ct-fee" type="number" min={0} inputMode="numeric" value={f.entryFee} onChange={(e) => set({ entryFee: Number(e.target.value) })} className="input tabular-nums" />
          <p className="hint">Use 0 for a free tournament.</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label htmlFor="ct-size" className="label">
              Players / team
            </label>
            <input id="ct-size" type="number" min={1} max={15} inputMode="numeric" value={f.teamSize} onChange={(e) => set({ teamSize: Number(e.target.value) })} className="input tabular-nums" />
          </div>
          <div>
            <label htmlFor="ct-max" className="label">
              Max teams
            </label>
            <input id="ct-max" type="number" min={2} max={64} inputMode="numeric" value={f.maxTeams} onChange={(e) => set({ maxTeams: Number(e.target.value) })} className="input tabular-nums" />
          </div>
        </div>
      </FormGroup>

      <FormGroup title="Prizes and rules">
        <div className="sm:col-span-2">
          <label htmlFor="ct-prizes" className="label">
            Prizes
          </label>
          <input id="ct-prizes" value={f.prizes} onChange={(e) => set({ prizes: e.target.value })} placeholder="₹10,000 + trophy, ₹3,000 runners-up" className="input" aria-describedby="ct-prizes-hint" />
          <p id="ct-prizes-hint" className="hint">
            Separate prizes with commas, winner first.
          </p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="ct-rules" className="label">
            Rules <span className="font-normal text-ink-3">(optional)</span>
          </label>
          <textarea id="ct-rules" value={f.rules} onChange={(e) => set({ rules: e.target.value })} rows={3} placeholder="Overs, timings, ball type…" className="input" />
        </div>
      </FormGroup>

      <div className="border-t border-line pt-5">
        <button disabled={busy} className="btn-primary w-full sm:w-auto">
          {busy ? "Creating…" : "Create tournament"}
        </button>
      </div>
    </form>
  );
}

function StallGrid() {
  const [events, setEvents] = useState<Event[]>([]);
  const [f, setF] = useState({ slug: "", rows: 2, cols: 6, price: 1500, size: "small" });
  useEffect(() => {
    api<{ events: Event[] }>("/api/events?when=week", { auth: false })
      .then((r) => {
        setEvents(r.events);
        setF((x) => ({ ...x, slug: x.slug || r.events[0]?.slug || "" }));
      })
      .catch(() => {});
  }, []);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          const r = await api<{ stalls: number }>(`/api/host/events/${f.slug}/stalls`, { body: { rows: f.rows, cols: f.cols, price: f.price, size: f.size } });
          toast.success(`${r.stalls} stalls are live`, { emoji: "🍢", description: "Merchants can book them on the event page." });
        } catch (x) {
          toast.error(x);
        }
      }}
    >
      <div>
        <label htmlFor="sg-event" className="label">
          Event
        </label>
        <select id="sg-event" value={f.slug} onChange={(e) => setF({ ...f, slug: e.target.value })} className="input">
          {events.map((ev) => (
            <option key={ev._id} value={ev.slug}>
              {ev.emoji} {ev.title}
            </option>
          ))}
        </select>
        {events.length === 0 && <p className="hint">No events this week.</p>}
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <label htmlFor="sg-rows" className="label">
            Rows
          </label>
          <input id="sg-rows" type="number" min={1} max={8} inputMode="numeric" value={f.rows} onChange={(e) => setF({ ...f, rows: Number(e.target.value) })} className="input tabular-nums" />
        </div>
        <div>
          <label htmlFor="sg-cols" className="label">
            Stalls per row
          </label>
          <input id="sg-cols" type="number" min={1} max={12} inputMode="numeric" value={f.cols} onChange={(e) => setF({ ...f, cols: Number(e.target.value) })} className="input tabular-nums" />
        </div>
        <div>
          <label htmlFor="sg-price" className="label">
            Price per stall (₹)
          </label>
          <input id="sg-price" type="number" min={0} inputMode="numeric" value={f.price} onChange={(e) => setF({ ...f, price: Number(e.target.value) })} className="input tabular-nums" />
        </div>
        <div>
          <label htmlFor="sg-size" className="label">
            Stall size
          </label>
          <select id="sg-size" value={f.size} onChange={(e) => setF({ ...f, size: e.target.value })} className="input">
            <option value="small">Small</option>
            <option value="large">Large</option>
          </select>
        </div>
      </div>
      <p className="hint mt-0">
        {f.rows} × {f.cols} = {f.rows * f.cols} stalls. The layout is locked once any stall is booked.
      </p>
      <button disabled={!f.slug} className="btn-primary w-full sm:w-auto">
        Create stall grid
      </button>
    </form>
  );
}

function Gate({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <main className="page-narrow">
      <PageHeader title="Organiser console" description="Run tournaments, enter live scores and sell event stalls." />
      <EmptyState className="mt-8" icon="trophy" title={title} body={body} action={action} />
    </main>
  );
}

export default function HostConsole() {
  const { user, ready, withLogin } = useAuth();
  const [mine, setMine] = useState<Tournament[] | null>(null);
  const [mineErr, setMineErr] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [detail, setDetail] = useState<TournamentDetail | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [tick, setTick] = useState(0);
  const [justCreated, setJustCreated] = useState<string | null>(null);
  const allowed = user?.role === "organizer" || user?.role === "merchant" || user?.role === "admin";
  // event stall layouts are set up by Nukkad admins (events have no owner account yet)
  const canStalls = user?.role === "admin";

  useEffect(() => {
    if (!allowed) return;
    api<{ organising: Tournament[] }>("/api/host/mine")
      .then((r) => {
        setMineErr(false);
        setMine(r.organising);
        setSel((s) => s ?? r.organising[0]?.slug ?? null);
      })
      .catch(() => setMineErr(true));
  }, [allowed, tick]);

  useEffect(() => {
    if (!sel || !allowed) return;
    api<TournamentDetail>(`/api/host/tournaments/${sel}`).then(setDetail).catch(() => {});
  }, [sel, allowed, tick]);

  const reload = () => setTick((x) => x + 1);
  const t = detail?.tournament.slug === sel ? detail?.tournament : undefined;
  const playable = (detail?.matches ?? []).filter((m) => !m.bye && m.teamA && m.teamB);
  const rounds = detail?.rounds ?? 0;

  if (ready && !user) return <Gate title="Log in to host" body="Run tournaments, enter live scores and sell event stalls." action={<button onClick={() => withLogin()} className="btn-primary">Log in</button>} />;
  if (ready && user && !allowed)
    return <Gate title="Organiser access needed" body="Venue owners and verified organisers can host tournaments. Join the list on the home page as an organiser and we'll set you up." action={<Link href="/" className="btn-secondary">Go to home</Link>} />;

  const setStatus = async (s: TournamentStatus) => {
    if (!t || t.status === s) return;
    setStatusBusy(true);
    try {
      await api(`/api/host/tournaments/${t.slug}/status`, { body: { status: s } });
      reload();
    } catch (x) {
      toast.error(x);
    } finally {
      setStatusBusy(false);
    }
  };

  return (
    <main className="page">
      <PageHeader
        title="Organiser console"
        description="Create tournaments, draw fixtures and keep scores live."
        actions={
          <a href="#create" className="btn-secondary">
            <Icon name="plus" size={16} /> New tournament
          </a>
        }
      />

      <div className="mt-8 grid gap-8 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <aside aria-labelledby="mine-title" className="lg:sticky lg:top-20 lg:self-start">
          <h2 id="mine-title" className="section-title mb-2">
            My tournaments {mine && <span className="font-normal tabular-nums text-ink-3">{mine.length}</span>}
          </h2>
          {mineErr ? (
            <ErrorState message="Couldn't load your tournaments." onRetry={reload} />
          ) : !mine ? (
            <div aria-hidden className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton h-14" />
              ))}
            </div>
          ) : mine.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line-strong px-4 py-5 text-sm text-ink-3">None yet. Create your first one below.</p>
          ) : (
            <ul className="panel max-h-80 overflow-y-auto p-1 lg:max-h-[calc(100svh-10rem)]">
              {mine.map((x) => {
                const on = sel === x.slug;
                return (
                  <li key={x._id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => setSel(x.slug)}
                      className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2.5 text-left transition-colors ${on ? "bg-subtle" : "hover:bg-subtle/70"}`}
                    >
                      <BizAvatar b={x} size={36} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm leading-snug [overflow-wrap:anywhere] ${on ? "font-semibold text-ink" : "font-medium text-ink"}`}>{x.title}</span>
                        <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-3">
                          <StatusBadge status={x.status} />
                          <span className="tabular-nums">
                            {x.teamsCount}/{x.maxTeams} teams
                          </span>
                        </span>
                      </span>
                      {on && <Icon name="chevronRight" size={16} className="hidden text-ink-3 lg:block" />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <div className="min-w-0 space-y-8">
          {sel && !t && !mineErr && (
            <div aria-hidden className="panel space-y-3 p-5">
              <div className="skeleton h-6 w-1/2" />
              <div className="skeleton h-4 w-1/3" />
              <div className="skeleton h-10 w-full" />
            </div>
          )}

          {t && detail && (
            <section aria-labelledby="manage-title" className="panel">
              <div className="flex flex-col gap-3 border-b border-line p-4 sm:flex-row sm:items-start sm:justify-between sm:p-5">
                <div className="flex min-w-0 gap-3">
                  <BizAvatar b={t} size={44} />
                  <div className="min-w-0">
                    <h2 id="manage-title" className="text-xl font-semibold leading-snug text-ink">
                      {t.title}
                    </h2>
                    <p className="mt-0.5 text-sm text-ink-2">
                      {whenIST(t.startsAt)} · <span className="capitalize">{t.format}</span> · {detail.teams.length} confirmed teams
                    </p>
                  </div>
                </div>
                <Link href={`/tournaments/${t.slug}`} className="btn-secondary btn-sm shrink-0 self-start">
                  Public page <Icon name="external" size={14} />
                </Link>
              </div>

              <div className="grid gap-5 border-b border-line p-4 sm:p-5 md:grid-cols-2">
                <div>
                  <p id="status-label" className="label">
                    Status
                  </p>
                  <div role="group" aria-labelledby="status-label" className="segmented">
                    {(["registration", "live", "completed"] as TournamentStatus[]).map((s) => (
                      <button key={s} type="button" aria-pressed={t.status === s} disabled={statusBusy} onClick={() => setStatus(s)}>
                        {statusLabel[s]}
                      </button>
                    ))}
                  </div>
                  <p className="hint">Moves one step at a time: registering, live, completed.</p>
                </div>
                <div>
                  <p className="label">Fixtures</p>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const r = await api<{ matches: number }>(`/api/host/tournaments/${t.slug}/fixtures`, { body: { shuffle } });
                          toast.success(`${r.matches} fixtures generated`, { emoji: "📋" });
                          reload();
                        } catch (x) {
                          toast.error(x);
                        }
                      }}
                      className="btn-primary"
                    >
                      {detail.matches.length ? "Regenerate fixtures" : "Generate fixtures"}
                    </button>
                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm text-ink-2">
                      <input type="checkbox" checked={shuffle} onChange={(e) => setShuffle(e.target.checked)} className="size-4 accent-[var(--color-ink)]" />
                      Random draw
                    </label>
                  </div>
                  <p className="hint">Drawing fixtures closes registration.</p>
                </div>
              </div>

              <div className="p-4 sm:p-5">
                <h3 className="section-title">Scores</h3>
                {playable.length > 0 ? (
                  <div className="mt-2 space-y-6">
                    {Array.from({ length: rounds }, (_, i) => playable.filter((m) => m.round === i + 1)).map((ms, i) =>
                      ms.length ? (
                        <div key={i}>
                          <h4 className="border-b border-line pb-2 text-sm font-medium text-ink-2">{roundName(i + 1, rounds, t.format)}</h4>
                          <ul className="grid gap-x-8 xl:grid-cols-2">
                            {ms.map((m) => (
                              <ScoreRow key={`${m._id}-${m.scoreA}-${m.scoreB}-${m.status}-${m.teamA?._id}-${m.teamB?._id}`} m={m} onSaved={reload} />
                            ))}
                          </ul>
                        </div>
                      ) : null
                    )}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-ink-3">
                    {detail.matches.length > 0 ? "Waiting for earlier rounds to decide who plays." : "Generate fixtures to start entering scores."}
                  </p>
                )}
              </div>
            </section>
          )}

          <section id="create" aria-labelledby="create-title" className="panel scroll-mt-20 p-4 sm:p-5">
            <h2 id="create-title" className="section-title">
              Create a tournament
            </h2>
            <p className="section-desc mb-5">Registrations open as soon as it&apos;s created.</p>
            {t && justCreated === t.slug && (
              <div role="status" className="mb-6 rounded-lg border border-success/25 bg-success-soft px-4 py-4">
                <p className="font-semibold text-ink">{t.title}: registrations are open</p>
                <p className="mb-3 mt-0.5 text-sm text-ink-2">Share it with team captains and your WhatsApp groups.</p>
                <ShareButtons
                  what="tournament"
                  path={`/tournaments/${t.slug}`}
                  text={`${t.title}: team registration is open on Nukkad. ${t.entryFee ? `Entry ${rupees(t.entryFee)}` : "Free entry"}, starts ${whenIST(t.startsAt)}.`}
                />
              </div>
            )}
            <CreateTournament
              onCreated={(slug) => {
                setSel(slug);
                setJustCreated(slug);
                reload();
              }}
            />
          </section>

          {canStalls && (
            <section aria-labelledby="stalls-title" className="panel p-4 sm:p-5">
              <h2 id="stalls-title" className="section-title">
                Sell stalls at an event
              </h2>
              <p className="section-desc mb-5">Food trucks and stalls book and pay on the event page.</p>
              <StallGrid />
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
