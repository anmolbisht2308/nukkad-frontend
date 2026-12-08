"use client";

import { toast } from "./Toast";
import { Icon, WhatsAppIcon } from "./Icon";

/** What is being shared, for the share counter in analytics. */
export type ShareWhat = "biz" | "deal" | "game" | "tournament" | "event" | "booking" | "live" | "pulse" | "app";
export type ShareVia = "whatsapp" | "native" | "copy";

/** Campaign tags on every shared link, so a visit from a share can be told apart from a direct visit. */
export const SHARE_CAMPAIGN = "launch26";

/** Absolute link to `path` with UTM tags. WhatsApp shares say so; the phone's share sheet can go anywhere, so it says "share". */
export function shareLink(path: string, via: ShareVia) {
  const u = new URL(path, window.location.origin);
  u.searchParams.set("utm_source", via === "whatsapp" ? "whatsapp" : "share");
  u.searchParams.set("utm_medium", "share");
  u.searchParams.set("utm_campaign", SHARE_CAMPAIGN);
  return u.toString();
}

type Listener = (what: ShareWhat, via: ShareVia) => void;
const listeners = new Set<Listener>();
/** Lets analytics count shares without this file knowing about it. */
export const onShare = (fn: Listener) => (listeners.add(fn), () => void listeners.delete(fn));
const emit = (what: ShareWhat, via: ShareVia) => listeners.forEach((fn) => fn(what, via));

/** Opens WhatsApp with the text and the tagged link. */
export function shareWhatsApp(text: string, path: string, what: ShareWhat) {
  emit(what, "whatsapp");
  window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${shareLink(path, "whatsapp")}`)}`, "_blank", "noopener");
}

/** The phone's own share sheet, or copy the link where there isn't one. */
export async function shareNative(text: string, path: string, what: ShareWhat) {
  try {
    if (navigator.share) {
      emit(what, "native");
      await navigator.share({ text, url: shareLink(path, "native") });
    } else {
      emit(what, "copy");
      await navigator.clipboard.writeText(`${text} ${shareLink(path, "copy")}`);
      toast.success("Link copied", { emoji: "🔗" });
    }
  } catch {
    /* closed the share sheet */
  }
}

/** WhatsApp first (that's how links travel in small cities), then the phone's own share sheet, then copy. */
export function ShareButtons({ text, path, what = "app", className = "" }: { text: string; path: string; what?: ShareWhat; className?: string }) {
  return (
    <div className={`flex gap-2 ${className}`}>
      <button type="button" onClick={() => shareWhatsApp(text, path, what)} className="btn flex-1 bg-[#25D366] text-ink hover:bg-[#1fc15c] active:bg-[#1aab51]">
        <WhatsAppIcon size={18} />
        WhatsApp
      </button>
      <button type="button" onClick={() => shareNative(text, path, what)} className="btn-secondary" aria-label="Share or copy link">
        <Icon name="share" size={17} />
        Share
      </button>
    </div>
  );
}

/** A single WhatsApp button for rows and cards (deals, open games). */
export function WhatsAppShare({ text, path, what, label, className = "" }: { text: string; path: string; what: ShareWhat; label: string; className?: string }) {
  return (
    <button type="button" onClick={() => shareWhatsApp(text, path, what)} aria-label={label} title={label} className={`btn-icon shrink-0 text-[#128C7E] ${className}`}>
      <WhatsAppIcon size={18} />
    </button>
  );
}
