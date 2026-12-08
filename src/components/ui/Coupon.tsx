"use client";

import { AnimatePresence, motion } from "motion/react";
import { QRCodeSVG } from "qrcode.react";
import { createContext, useContext, useId, useState, type ReactNode } from "react";
import { api, type Business } from "@/lib/api";
import { useAuth } from "../Auth";
import { toast } from "@/components/ui/Toast";
import { ModalEffects, useFocusTrap } from "@/components/ui/overlay";
import { BizAvatar } from "@/components/ui/Primitives";
import { Icon, WhatsAppIcon } from "@/components/ui/Icon";
import { shareWhatsApp } from "@/components/ui/Share";
import { track } from "@/lib/track";

/** `endsAt` is optional: pass the deal's end time and the coupon shows how long it's valid. */
type Shown = { code: string; deal?: string; title: string; business: Pick<Business, "name" | "emoji" | "theme"> & { slug?: string }; endsAt?: string };
type Ctx = { claim: (dealId: string, title: string, business: Shown["business"], endsAt?: string) => void; show: (s: Shown) => void };

const CouponCtx = createContext<Ctx | null>(null);
export const useCoupon = () => useContext(CouponCtx)!;

const validUntil = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });

export function CouponProvider({ children }: { children: ReactNode }) {
  const { withLogin } = useAuth();
  const [shown, setShown] = useState<Shown | null>(null);

  const show = (s: Shown) => {
    if (s.deal) track("coupon_open", { deal: s.deal });
    setShown(s);
  };

  const claim: Ctx["claim"] = (dealId, title, business, endsAt) => {
    track("claim_tap", { slug: business.slug, deal: dealId });
    withLogin(async () => {
      try {
        const r = await api<{ claim: { code: string } }>(`/api/deals/${dealId}/claim`, { method: "POST" });
        show({ code: r.claim.code, deal: dealId, title, business, endsAt });
      } catch (e) {
        toast.error(e, { emoji: "🎟️" });
      }
    }, "claim");
  };

  return (
    <CouponCtx.Provider value={{ claim, show }}>
      {children}
      <AnimatePresence>{shown && <CouponDialog key={shown.code} c={shown} onClose={() => setShown(null)} />}</AnimatePresence>
    </CouponCtx.Provider>
  );
}

function CouponDialog({ c, onClose }: { c: Shown; onClose: () => void }) {
  const trap = useFocusTrap<HTMLDivElement>();
  const id = useId();
  const [sheet] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 639.98px)").matches);
  const [expired] = useState(() => (c.endsAt ? new Date(c.endsAt).getTime() < Date.now() : false));

  return (
    <>
      <ModalEffects onClose={onClose} />
      <motion.div aria-hidden className="fixed inset-0 z-[85] bg-ink/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} onClick={onClose} />
      <div className="pointer-events-none fixed inset-0 z-[86] flex items-end justify-center sm:items-center sm:p-6">
        <motion.div
          ref={trap}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          aria-describedby={`${id}-how`}
          tabIndex={-1}
          className="pointer-events-auto max-h-[94dvh] w-full overflow-y-auto rounded-t-xl bg-surface px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-2 text-ink shadow-pop outline-none sm:max-w-sm sm:rounded-xl sm:p-6"
          initial={sheet ? { y: "100%" } : { opacity: 0, y: 12, scale: 0.98 }}
          animate={sheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
          exit={sheet ? { y: "100%" } : { opacity: 0, y: 8, scale: 0.98 }}
          transition={sheet ? { type: "spring", stiffness: 380, damping: 38 } : { duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          <div aria-hidden className="mx-auto mb-3 h-1 w-9 rounded-full bg-line-strong sm:hidden" />

          <div className="flex items-start gap-3">
            <BizAvatar b={c.business} size={40} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink-2">{c.business.name}</p>
              <h2 id={`${id}-title`} className="font-display text-2xl leading-[1.1]">
                {c.title}
              </h2>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="btn-icon -mr-2 -mt-1 size-10">
              <Icon name="x" size={20} />
            </button>
          </div>

          {/* the code is the point of this screen: big, high contrast, scannable */}
          {/* drawn as a real ticket stub: notched sides, perforation between the QR and the code */}
          <div className="ticket mt-5 flex flex-col items-center bg-[#f2b705] px-4 pb-5 pt-5 [--cut:calc(100%-6.6rem)]">
            <div className="rounded-md bg-white p-2 ring-2 ring-ink">
              <QRCodeSVG value={`NUKKAD:${c.code}`} size={176} level="M" fgColor="#17140f" bgColor="#ffffff" title={`QR code for coupon ${c.code}`} />
            </div>
            <span aria-hidden className="ticket-cut mt-5 w-full" />
            <p className="mt-3 text-xs font-bold uppercase tracking-widest text-ink">Coupon code</p>
            <p className="mt-0.5 select-all break-all text-center font-mono text-4xl font-bold tracking-[0.18em] text-ink">
              {c.code}
            </p>
            {c.endsAt && (
              <p className={`mt-3 inline-flex items-center gap-1.5 text-sm ${expired ? "font-semibold text-danger" : "font-medium text-ink"}`}>
                <Icon name="clock" size={15} />
                {expired ? "This deal has ended" : `Valid until ${validUntil(c.endsAt)}`}
              </p>
            )}
          </div>

          <p id={`${id}-how`} className="mt-4 flex items-start gap-2 text-sm text-ink-2">
            <Icon name="store" size={16} className="mt-0.5 text-ink-3" />
            <span>
              <span className="font-semibold text-ink">Show this at the counter.</span> It&apos;s also saved in My coupons.
            </span>
          </p>

          <button onClick={onClose} className="btn-primary btn-lg mt-5 w-full">
            Done
          </button>
          {/* the code itself is never shared: friends get the business page and claim their own */}
          <button
            type="button"
            onClick={() => shareWhatsApp(`${c.title} at ${c.business.name} on Nukkad. Get your own coupon free:`, c.business.slug ? `/b/${c.business.slug}` : "/pulse", "deal")}
            className="btn-ghost mt-2 w-full"
          >
            <WhatsAppIcon size={18} className="text-[#128C7E]" />
            Tell a friend
          </button>
        </motion.div>
      </div>
    </>
  );
}
