"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type Business, type Review } from "@/lib/api";
import { dayIST } from "@/lib/format";
import { useAuth } from "../Auth";
import { toast } from "../ui/Toast";

type Data = { rating: Business["rating"]; items: Review[]; me?: { canReview: boolean; visit: string | null } };

const Stars = ({ n, size = "text-base" }: { n: number; size?: string }) => (
  <span className={`${size} tracking-tight text-saffron-deep`} aria-label={`${n} out of 5`}>
    {"★".repeat(Math.round(n))}
    <span className="text-ink/15">{"★".repeat(5 - Math.round(n))}</span>
  </span>
);

/** Reviews only from people Nukkad saw walk in: a redeemed coupon or a played booking. */
export function Reviews({ business: b, onRating }: { business: Business; onRating?: (r: Business["rating"]) => void }) {
  const { user, withLogin } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [writing, setWriting] = useState(false);
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Data>(`/api/businesses/${b.slug}/reviews`).then(setData).catch(() => {}), [b.slug]);
  useEffect(() => {
    load();
  }, [load, user]);

  const mine = data?.items.find((r) => r.mine);
  const canReview = !!data?.me?.canReview && user?.id !== undefined;

  const submit = async (f: FormData) => {
    if (!stars) return toast.error("Tap the stars to rate");
    setBusy(true);
    try {
      await api(`/api/businesses/${b.slug}/reviews`, { body: { rating: stars, text: String(f.get("text") ?? "").trim() || undefined } });
      toast.success(mine ? "Review updated" : "Thanks for the review!", { emoji: "⭐", description: mine ? undefined : "+10 Nukkad Points" });
      setWriting(false);
      const fresh = await api<Data>(`/api/businesses/${b.slug}/reviews`);
      setData(fresh);
      onRating?.(fresh.rating);
    } catch (x) {
      toast.error(x);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section id="reviews" className="scroll-mt-24 rounded-3xl bg-white p-6 shadow-[0_20px_60px_-35px_rgba(0,0,0,0.35)]">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-2xl font-extrabold">Reviews</h2>
        {data?.rating.count ? (
          <p className="flex items-center gap-2 text-sm">
            <Stars n={data.rating.avg} /> <span className="font-semibold">{data.rating.avg.toFixed(1)}</span>
            <span className="text-ink/60">· {data.rating.count} verified</span>
          </p>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-ink/60">✓ Every review here is from someone who used a Nukkad coupon or played a booking at this place.</p>

      {/* write or edit */}
      {canReview && !writing && (
        <button
          onClick={() => {
            setStars(mine?.rating ?? 0);
            setWriting(true);
          }}
          className="btn-primary mt-4 w-full"
        >
          {mine ? "Edit your review" : `You visited ${b.name}. How was it?`}
        </button>
      )}
      {writing && (
        <form
          className="mt-4 space-y-3 rounded-2xl bg-cream p-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          <div role="radiogroup" aria-label="Your rating" className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={stars === n}
                aria-label={`${n} star${n > 1 ? "s" : ""}`}
                onClick={() => setStars(n)}
                className={`grid h-11 w-11 place-items-center rounded-xl text-3xl transition ${n <= stars ? "text-saffron-deep" : "text-ink/20"} hover:scale-110`}
              >
                ★
              </button>
            ))}
          </div>
          <textarea name="text" defaultValue={mine?.text ?? ""} maxLength={400} rows={3} placeholder="What did you have? Would you go back?" className="w-full rounded-2xl border-2 border-ink/10 bg-white px-4 py-3 outline-none focus:border-saffron" />
          <div className="flex gap-2">
            <button disabled={busy} className="btn-primary flex-1">{busy ? "Posting…" : mine ? "Update" : "Post review"}</button>
            <button type="button" onClick={() => setWriting(false)} className="rounded-2xl bg-ink/5 px-4 font-semibold">Cancel</button>
          </div>
        </form>
      )}
      {!user && (
        <p className="mt-4 text-sm text-ink/60">
          Been here with a Nukkad coupon?{" "}
          <button onClick={() => withLogin()} className="font-semibold text-ink underline underline-offset-4">Log in to review</button>
        </p>
      )}
      {user && data?.me && !data.me.canReview && (
        <p className="mt-4 rounded-2xl bg-cream px-4 py-3 text-sm text-ink/70">
          Claim a deal here and show the code at the counter{b.kind === "sports_venue" ? ", or play a booking," : ""} to leave a review.
        </p>
      )}

      {/* list */}
      <div className="mt-4 divide-y divide-ink/5">
        {data && data.items.length === 0 && <p className="py-2 text-sm text-ink/60">No reviews yet. The first visitor with a Nukkad coupon gets to set the bar.</p>}
        {data?.items.map((r) => (
          <article key={r._id} className="py-3">
            <p className="flex flex-wrap items-center gap-x-2 text-sm">
              <Stars n={r.rating} />
              <span className="font-semibold">{r.mine ? "You" : r.by}</span>
              <span className="rounded-full bg-mint/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">✓ {r.visit === "booking" ? "Played here" : "Visited with a coupon"}</span>
              <span className="text-xs text-ink/60">{dayIST(r.at)}</span>
            </p>
            {r.text && <p className="mt-1 text-ink/80">{r.text}</p>}
            {r.reply && (
              <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-sm">
                <span className="font-semibold">Reply from {b.name}:</span> {r.reply.text}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
