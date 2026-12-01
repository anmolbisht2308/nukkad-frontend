"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { api, type Business, type Review } from "@/lib/api";
import { dayIST } from "@/lib/format";
import { useAuth } from "../Auth";
import { Icon } from "../ui/Icon";
import { ErrorState, SectionHeader } from "../ui/Primitives";
import { toast } from "../ui/Toast";

type Data = { rating: Business["rating"]; items: Review[]; me?: { canReview: boolean; visit: string | null } };

/** Read-only star rating, announced as one image ("4.0 out of 5"). */
export function RatingStars({ value, size = 14 }: { value: number; size?: number }) {
  const n = Math.round(value);
  return (
    <span role="img" aria-label={`${value.toFixed(1)} out of 5`} className="inline-flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} strokeWidth={1.5} {...(i <= n ? { fill: "currentColor" } : {})} className={i <= n ? "text-accent" : "text-line-strong"} />
      ))}
    </span>
  );
}

/** Star input: a radio group with arrow-key support. */
function StarInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const next = e.key === "ArrowRight" || e.key === "ArrowUp" ? Math.min(5, value + 1) : e.key === "ArrowLeft" || e.key === "ArrowDown" ? Math.max(1, value - 1) : null;
    if (next === null) return;
    e.preventDefault();
    onChange(next);
    (ref.current?.children[next - 1] as HTMLElement | undefined)?.focus();
  };
  return (
    <div ref={ref} role="radiogroup" aria-labelledby="rating-label" className="flex gap-1" onKeyDown={onKey}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          tabIndex={value === n || (value === 0 && n === 1) ? 0 : -1}
          onClick={() => onChange(n)}
          className={`grid size-11 place-items-center rounded-md transition-colors hover:bg-subtle ${n <= value ? "text-accent" : "text-line-strong"}`}
        >
          <Icon name="star" size={28} strokeWidth={1.5} {...(n <= value ? { fill: "currentColor" } : {})} />
        </button>
      ))}
    </div>
  );
}

/** Reviews only from people Nukkad saw walk in: a redeemed coupon or a played booking. */
export function Reviews({ business: b, onRating }: { business: Business; onRating?: (r: Business["rating"]) => void }) {
  const { user, withLogin } = useAuth();
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(false);
  const [writing, setWriting] = useState(false);
  const [stars, setStars] = useState(0);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api<Data>(`/api/businesses/${b.slug}/reviews`)
        .then((d) => {
          setErr(false);
          setData(d);
        })
        .catch(() => setErr(true)),
    [b.slug]
  );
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
    <section id="reviews" aria-labelledby="reviews-title" className="scroll-mt-24">
      <SectionHeader
        id="reviews-title"
        title="Reviews"
        action={
          data?.rating.count ? (
            <p className="flex items-center gap-1.5 text-sm">
              <RatingStars value={data.rating.avg} />
              <span className="font-semibold tabular-nums text-ink">{data.rating.avg.toFixed(1)}</span>
              <span className="text-ink-3">· {data.rating.count} verified</span>
            </p>
          ) : undefined
        }
      />
      <p className="-mt-1 flex items-start gap-1.5 text-sm text-ink-3">
        <Icon name="check" size={15} className="mt-0.5 text-success" />
        Every review is from someone who used a Nukkad coupon or played a booking here.
      </p>

      {/* write or edit */}
      {canReview && !writing && (
        <button
          type="button"
          onClick={() => {
            setStars(mine?.rating ?? 0);
            setWriting(true);
          }}
          className={`mt-4 w-full sm:w-auto ${mine ? "btn-secondary" : "btn-primary"}`}
        >
          <Icon name={mine ? "edit" : "star"} size={16} />
          {mine ? "Edit your review" : `You visited ${b.name}. How was it?`}
        </button>
      )}
      {writing && (
        <form
          className="panel mt-4 space-y-4 p-4 sm:p-5"
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
        >
          <div>
            <p id="rating-label" className="label">Your rating</p>
            <StarInput value={stars} onChange={setStars} />
          </div>
          <div>
            <label htmlFor="review-text" className="label">
              Your review <span className="font-normal text-ink-3">(optional)</span>
            </label>
            <textarea id="review-text" name="text" defaultValue={mine?.text ?? ""} maxLength={400} rows={3} placeholder="What did you have? Would you go back?" className="input" />
            <p className="hint">Up to 400 characters.</p>
          </div>
          <div className="flex gap-2">
            <button disabled={busy} className="btn-primary flex-1 sm:flex-none">{busy ? "Posting…" : mine ? "Update" : "Post review"}</button>
            <button type="button" onClick={() => setWriting(false)} className="btn-ghost">Cancel</button>
          </div>
        </form>
      )}
      {!user && (
        <p className="mt-4 text-sm text-ink-2">
          Been here with a Nukkad coupon?{" "}
          <button type="button" onClick={() => withLogin()} className="link">Log in to review</button>
        </p>
      )}
      {user && data?.me && !data.me.canReview && (
        <p className="mt-4 rounded-md bg-subtle px-3 py-2.5 text-sm text-ink-2">
          Claim a deal here and show the code at the counter{b.kind === "sports_venue" ? ", or play a booking," : ""} to leave a review.
        </p>
      )}

      {/* list */}
      {err && !data ? (
        <div className="mt-4">
          <ErrorState message="Couldn't load reviews." onRetry={load} />
        </div>
      ) : !data ? (
        <div className="mt-4 divide-y divide-line border-t border-line" aria-busy="true" aria-label="Loading reviews">
          {[0, 1].map((i) => (
            <div key={i} className="space-y-2 py-4">
              <div className="skeleton h-4 w-1/3" />
              <div className="skeleton h-3 w-2/3" />
            </div>
          ))}
        </div>
      ) : data.items.length === 0 ? (
        <p className="mt-4 border-t border-line pt-4 text-sm text-ink-3">No reviews yet. The first visitor with a Nukkad coupon gets to set the bar.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line border-t border-line">
          {data.items.map((r) => (
            <li key={r._id} className="py-4">
              <article>
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-semibold text-ink">{r.mine ? "You" : r.by}</span>
                  <span className="badge-success">
                    <Icon name="check" size={12} />
                    {r.visit === "booking" ? "Played here" : "Visited with a coupon"}
                  </span>
                  <span className="text-xs text-ink-3">{dayIST(r.at)}</span>
                </p>
                <div className="mt-1.5">
                  <RatingStars value={r.rating} />
                </div>
                {r.text && <p className="mt-1.5 text-ink">{r.text}</p>}
                {r.reply && (
                  <div className="mt-3 border-l-2 border-line-strong pl-3 text-sm">
                    <p className="font-semibold text-ink">Reply from {b.name}</p>
                    <p className="mt-0.5 text-ink-2">{r.reply.text}</p>
                  </div>
                )}
              </article>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
