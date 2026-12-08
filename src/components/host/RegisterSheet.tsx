"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { api, ApiError } from "@/lib/api";
import type { Tournament } from "@/lib/host";
import { pay, PAYMENTS_LIVE, rupees, type PaymentOrder } from "@/lib/pay";
import { ModalEffects } from "@/components/ui/overlay";
import { Icon } from "@/components/ui/Icon";

type Player = { name: string; phone: string };

/** Bottom sheet: team name + players, then pay the entry fee (mock or Razorpay). */
export function RegisterSheet({ t, open, onClose, onDone }: { t: Tournament; open: boolean; onClose: () => void; onDone: () => void }) {
  return <AnimatePresence>{open && <Sheet t={t} onClose={onClose} onDone={onDone} />}</AnimatePresence>;
}

function Sheet({ t, onClose, onDone }: { t: Tournament; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState("");
  const [players, setPlayers] = useState<Player[]>(() => Array.from({ length: t.teamSize }, () => ({ name: "", phone: "" })));
  const [step, setStep] = useState<"form" | "paying" | "done">("form");
  const [err, setErr] = useState<string | null>(null);

  const setPlayer = (i: number, p: Partial<Player>) => setPlayers((ps) => ps.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const submit = async () => {
    setErr(null);
    const filled = players.filter((p) => p.name.trim());
    if (filled.length < t.teamSize) return setErr(`Add at least ${t.teamSize} player${t.teamSize > 1 ? "s" : ""}`);
    if (t.entryFee > 0 && !PAYMENTS_LIVE) return setErr("Paid entries can't be taken online yet. Pay the organiser directly.");
    setStep("paying");
    try {
      const r = await api<{ team: { _id: string; paid: boolean }; order?: PaymentOrder }>(`/api/host/tournaments/${t.slug}/register`, {
        body: { teamName: name, players: filled.map((p) => ({ name: p.name.trim(), phone: p.phone.trim() || undefined })) },
      });
      if (r.order) {
        const proof = await pay(r.order, { name: t.title, description: `Entry fee for ${name}` });
        await api(`/api/host/tournaments/${t.slug}/teams/${r.team._id}/confirm`, { body: { proof } });
      }
      setStep("done");
      setTimeout(onDone, 1400);
    } catch (e) {
      setErr((e as ApiError).message);
      setStep("form");
    }
  };

  return (
    <>
      <ModalEffects onClose={onClose} />
      <motion.div className="fixed inset-0 z-[80] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
      <div className="pointer-events-none fixed inset-0 z-[81] flex items-end justify-center sm:items-center sm:p-4">
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-title"
          className="pointer-events-auto flex max-h-[92svh] w-full flex-col overflow-hidden rounded-t-xl bg-surface shadow-pop sm:max-w-md sm:rounded-xl"
          initial={{ y: "100%", opacity: 0.6 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", stiffness: 380, damping: 38 }}
        >
          {step === "done" ? (
            <div className="px-6 py-12 text-center" role="status">
              <span aria-hidden className="mx-auto grid size-14 place-items-center rounded-lg bg-success-soft text-3xl">
                {t.emoji}
              </span>
              <h2 id="register-title" className="mt-4 text-xl font-semibold text-ink">
                {name} is in!
              </h2>
              <p className="mt-1 text-sm text-ink-2">You earned Nukkad Points. See you on match day.</p>
            </div>
          ) : (
            <form
              className="flex min-h-0 flex-1 flex-col"
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <p className="text-sm text-ink-3">Register a team</p>
                  <h2 id="register-title" className="text-lg font-semibold leading-snug text-ink">
                    {t.title}
                  </h2>
                </div>
                <button type="button" onClick={onClose} className="btn-icon -mr-2 shrink-0" aria-label="Close">
                  <Icon name="x" />
                </button>
              </div>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                <div>
                  <label htmlFor="reg-team" className="label">
                    Team name
                  </label>
                  <input id="reg-team" required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Team name" autoComplete="off" className="input" />
                </div>

                <fieldset>
                  <legend className="label">
                    Players <span className="font-normal text-ink-3">· at least {t.teamSize}, captain first</span>
                  </legend>
                  <ol className="space-y-2">
                    {players.map((p, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span aria-hidden className="w-5 shrink-0 text-right text-sm tabular-nums text-ink-3">
                          {i + 1}
                        </span>
                        <input value={p.name} onChange={(e) => setPlayer(i, { name: e.target.value })} placeholder="Name" aria-label={`Player ${i + 1} name`} autoComplete="off" className="input min-w-0 flex-1" />
                        <input
                          value={p.phone}
                          onChange={(e) => setPlayer(i, { phone: e.target.value })}
                          inputMode="numeric"
                          placeholder="Phone"
                          aria-label={`Player ${i + 1} phone (optional)`}
                          autoComplete="off"
                          className="input w-[6.75rem] shrink-0 sm:w-32"
                        />
                        {players.length > t.teamSize ? (
                          <button type="button" onClick={() => setPlayers((ps) => ps.filter((_, j) => j !== i))} className="btn-icon size-10 shrink-0 hover:text-danger" aria-label={`Remove player ${i + 1}`}>
                            <Icon name="x" size={16} />
                          </button>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                  <p className="hint ml-7">Phone numbers are optional and only shared with the organiser.</p>
                  {players.length < t.teamSize + 4 && (
                    <button type="button" onClick={() => setPlayers((ps) => [...ps, { name: "", phone: "" }])} className="btn-ghost btn-sm ml-5 mt-2">
                      <Icon name="plus" size={16} /> Add substitute
                    </button>
                  )}
                </fieldset>
              </div>

              <div className="border-t border-line px-5 py-4 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-4">
                {err && (
                  <p role="alert" className="field-error mb-3 mt-0">
                    {err}
                  </p>
                )}
                <button disabled={step === "paying"} className="btn-primary btn-lg w-full">
                  {step === "paying" ? "Processing…" : t.entryFee ? `Pay ${rupees(t.entryFee)} & register` : "Register for free"}
                </button>
              </div>
            </form>
          )}
        </motion.div>
      </div>
    </>
  );
}
