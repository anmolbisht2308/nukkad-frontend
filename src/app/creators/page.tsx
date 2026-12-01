"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/Auth";
import { useCity } from "@/components/City";
import { api, ApiError, type Business } from "@/lib/api";
import { compact } from "@/lib/format";
import type { Creator } from "@/lib/social";
import { toast } from "@/components/ui/Toast";
import { ModalEffects } from "@/components/ui/overlay";
import { Icon } from "@/components/ui/Icon";
import { EmptyState, ErrorState, PageHeader } from "@/components/ui/Primitives";

const NICHES = ["all", "food", "cafes", "desserts", "fitness", "running", "rides", "travel"];

function HireSheet({ creator, onClose }: { creator: Creator; onClose: () => void }) {
  const [biz, setBiz] = useState<Business[]>([]);
  const [businessId, setBusinessId] = useState("");
  const [brief, setBrief] = useState("");
  const [budget, setBudget] = useState(creator.ratePerPost);
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    api<{ items: Business[] }>("/api/merchant/businesses")
      .then((r) => {
        setBiz(r.items);
        setBusinessId(r.items[0]?._id ?? "");
      })
      .catch(() => setErr("Only business accounts can hire creators."));
  }, []);
  return (
    <>
      <ModalEffects onClose={onClose} />
      <motion.div className="fixed inset-0 z-[80] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
      <div className="pointer-events-none fixed inset-0 z-[81] flex items-end justify-center sm:items-center sm:p-4">
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hire-title"
          initial={{ y: "100%", opacity: 0.6 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 38 }}
          className="pointer-events-auto max-h-[92svh] w-full overflow-y-auto rounded-t-xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-pop sm:max-w-md sm:rounded-xl sm:pb-5"
        >
          {state === "done" ? (
            <div className="py-6 text-center" role="status">
              <span className="mx-auto grid size-12 place-items-center rounded-lg bg-success-soft text-success">
                <Icon name="check" size={24} />
              </span>
              <h2 id="hire-title" className="mt-4 text-xl font-semibold text-ink">
                Request sent to @{creator.handle}
              </h2>
              <p className="mt-1 text-sm text-ink-2">When they accept, a tracked deal goes live so you can see exactly how many customers their post brings.</p>
              <button onClick={onClose} className="btn-primary mt-6 w-full">
                Done
              </button>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setState("busy");
                setErr(null);
                try {
                  await api("/api/campaigns", { body: { businessId, creatorId: creator._id, brief, budget } });
                  setState("done");
                  toast.success(`Request sent to @${creator.handle}`, { emoji: "📸" });
                } catch (x) {
                  setErr((x as ApiError).message);
                  setState("idle");
                }
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 id="hire-title" className="text-lg font-semibold text-ink">
                    Hire @{creator.handle}
                  </h2>
                  <p className="text-sm text-ink-3">Usually ₹{creator.ratePerPost.toLocaleString("en-IN")} per post</p>
                </div>
                <button type="button" onClick={onClose} className="btn-icon -mr-2 -mt-1 shrink-0" aria-label="Close">
                  <Icon name="x" />
                </button>
              </div>
              <div className="mt-5 space-y-4">
                <div>
                  <label htmlFor="hire-biz" className="label">
                    Business to promote
                  </label>
                  <select id="hire-biz" value={businessId} onChange={(e) => setBusinessId(e.target.value)} className="input">
                    {biz.map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="hire-brief" className="label">
                    Brief
                  </label>
                  <textarea id="hire-brief" required minLength={10} rows={4} value={brief} onChange={(e) => setBrief(e.target.value)} placeholder="What should they post? e.g. A reel of our new waffles on opening weekend" className="input" />
                </div>
                <div>
                  <label htmlFor="hire-budget" className="label">
                    Budget (₹)
                  </label>
                  <input id="hire-budget" type="number" min={100} inputMode="numeric" value={budget} onChange={(e) => setBudget(Number(e.target.value))} className="input tabular-nums" />
                </div>
              </div>
              {err && (
                <p role="alert" className="field-error">
                  {err}
                </p>
              )}
              <button disabled={state === "busy" || !businessId} className="btn-primary btn-lg mt-5 w-full">
                {state === "busy" ? "Sending…" : "Send request"}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </>
  );
}

function CreatorCard({ c, onHire }: { c: Creator; onHire: () => void }) {
  return (
    <li className="panel flex flex-col p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-md bg-subtle text-2xl">
          {c.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold leading-snug text-ink">{c.name}</h2>
          <p className="text-sm text-ink-3 [overflow-wrap:anywhere]">
            @{c.handle}
            {c.area && ` · ${c.area}`}
          </p>
        </div>
        <span className="badge shrink-0 capitalize">{c.platform}</span>
      </div>
      {c.bio && <p className="mt-3 line-clamp-2 text-sm text-ink-2">{c.bio}</p>}
      {c.niches.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5" aria-label="Niches">
          {c.niches.map((n) => (
            <li key={n} className="badge">
              #{n}
            </li>
          ))}
        </ul>
      )}
      <dl className="mt-4 grid grid-cols-3 divide-x divide-line rounded-md border border-line">
        <div className="px-3 py-2">
          <dt className="text-xs text-ink-3">Followers</dt>
          <dd className="font-semibold tabular-nums text-ink">{compact(c.followers)}</dd>
        </div>
        <div className="px-3 py-2">
          <dt className="text-xs text-ink-3">Per post</dt>
          <dd className="font-semibold tabular-nums text-ink">₹{compact(c.ratePerPost)}</dd>
        </div>
        <div className="px-3 py-2">
          <dt className="text-xs text-ink-3">Campaigns</dt>
          <dd className="font-semibold tabular-nums text-ink">{c.completed}</dd>
        </div>
      </dl>
      <div className="mt-auto pt-4">
        <button type="button" onClick={onHire} className="btn-secondary w-full">
          Hire for a campaign
        </button>
      </div>
    </li>
  );
}

export default function Creators() {
  const { user, withLogin } = useAuth();
  const { city } = useCity();
  const [niche, setNiche] = useState("all");
  const [items, setItems] = useState<Creator[] | null>(null);
  const [err, setErr] = useState(false);
  const [tick, setTick] = useState(0);
  const [hire, setHire] = useState<Creator | null>(null);
  const isBiz = user?.role === "merchant" || user?.role === "admin";

  useEffect(() => {
    api<{ items: Creator[] }>(`/api/creators?city=${city.slug}${niche !== "all" ? `&niche=${niche}` : ""}`, { auth: false })
      .then((r) => {
        setErr(false);
        setItems(r.items);
      })
      .catch(() => setErr(true));
  }, [niche, city.slug, tick]);

  const pick = (n: string) => {
    if (n === niche) return;
    setItems(null);
    setNiche(n);
  };

  return (
    <main className="page">
      <PageHeader
        eyebrow="Creator marketplace"
        title="Hire local creators"
        description={`${city.name}'s food bloggers, runners and riders. Every campaign comes with its own tracked deal, so you see the footfall, not just the likes.`}
        actions={
          <Link href="/creator" className="btn-secondary">
            Become a creator <Icon name="arrowRight" size={16} />
          </Link>
        }
      />

      <div className="no-scrollbar -mx-4 mt-6 overflow-x-auto px-4 sm:mx-0 sm:px-0">
        <div role="group" aria-label="Filter by niche" className="flex w-max gap-2">
          {NICHES.map((n) => (
            <button key={n} type="button" aria-pressed={niche === n} onClick={() => pick(n)} className="chip min-h-10 capitalize sm:min-h-8">
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        {err ? (
          <ErrorState message="Couldn't load creators." onRetry={() => setTick((x) => x + 1)} />
        ) : !items ? (
          <ul aria-hidden className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <li key={i} className="panel space-y-3 p-5">
                <div className="flex gap-3">
                  <span className="skeleton size-12" />
                  <span className="flex-1 space-y-2">
                    <span className="skeleton block h-4 w-2/3" />
                    <span className="skeleton block h-3 w-1/2" />
                  </span>
                </div>
                <span className="skeleton block h-10" />
                <span className="skeleton block h-14" />
              </li>
            ))}
          </ul>
        ) : items.length === 0 ? (
          <EmptyState
            icon="camera"
            title="No creators here yet"
            body={niche === "all" ? `Nobody in ${city.name} has listed yet. Know a local creator? Send them to the creator studio.` : `No ${niche} creators yet. Try another niche.`}
            action={
              niche === "all" ? (
                <Link href="/creator" className="btn-secondary">
                  Open creator studio
                </Link>
              ) : (
                <button type="button" onClick={() => pick("all")} className="btn-secondary">
                  Show all niches
                </button>
              )
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((c) => (
              <CreatorCard key={c._id} c={c} onHire={() => (user ? (isBiz ? setHire(c) : toast.info("Business accounts only", { description: "Log in with a business account to hire creators." })) : withLogin())} />
            ))}
          </ul>
        )}
      </div>
      <AnimatePresence>{hire && <HireSheet creator={hire} onClose={() => setHire(null)} />}</AnimatePresence>
    </main>
  );
}
