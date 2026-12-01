"use client";

import { toast } from "./Toast";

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
        className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-[#25D366] py-3 font-semibold text-ink"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4a.5.5 0 0 0 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.3.8 3.2.7a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3Z" /></svg>
        WhatsApp
      </button>
      <button type="button" onClick={native} className="rounded-2xl bg-ink/5 px-4 py-3 font-semibold" aria-label="Share or copy link">
        Share
      </button>
    </div>
  );
}
