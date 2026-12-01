"use client";

import { toast } from "./Toast";
import { Icon, WhatsAppIcon } from "./Icon";

/** WhatsApp first (that's how links travel in small cities), then the phone's own share sheet, then copy. */
export function ShareButtons({ text, path, className = "" }: { text: string; path: string; className?: string }) {
  const url = () => `${window.location.origin}${path}`;
  const native = async () => {
    try {
      if (navigator.share) await navigator.share({ text, url: url() });
      else {
        await navigator.clipboard.writeText(`${text} ${url()}`);
        toast.success("Link copied", { emoji: "🔗" });
      }
    } catch {
      /* closed the share sheet */
    }
  };
  return (
    <div className={`flex gap-2 ${className}`}>
      <button
        type="button"
        onClick={() => window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url()}`)}`, "_blank", "noopener")}
        className="btn flex-1 bg-[#25D366] text-ink hover:bg-[#1fc15c] active:bg-[#1aab51]"
      >
        <WhatsAppIcon size={18} />
        WhatsApp
      </button>
      <button type="button" onClick={native} className="btn-secondary" aria-label="Share or copy link">
        <Icon name="share" size={17} />
        Share
      </button>
    </div>
  );
}
