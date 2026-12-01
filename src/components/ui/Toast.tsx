"use client";

import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "motion/react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Icon as LineIcon, type IconName } from "./Icon";

/* ───────────────────────── Toasts ─────────────────────────
   Call from anywhere (no hook needed):
     toast.success("Deal is live", { description: "Followers were notified" })
     toast.error(err)                       // Error / ApiError / string
     toast.info("Copied")
     toast.success("You're booked!", { celebrate: true, emoji: "🏏" })
     toast.promise(save(), { loading: "Saving…", success: "Saved", error: (e) => e.message })
   <Toaster /> is mounted once in the root layout. */

type Kind = "success" | "error" | "info" | "loading";
type Action = { label: string; onClick: () => void };
type Options = { description?: ReactNode; emoji?: string; duration?: number; action?: Action; celebrate?: boolean; id?: string };
type Item = Options & { id: string; kind: Kind; title: ReactNode; createdAt: number };

const DEFAULT_MS: Record<Kind, number> = { success: 3600, info: 3600, error: 5200, loading: Infinity };
const MAX_VISIBLE = 3;

let items: Item[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
let seq = 0;

function push(kind: Kind, title: ReactNode, opts: Options = {}) {
  const id = opts.id ?? `t${++seq}`;
  const next: Item = { ...opts, id, kind, title, createdAt: Date.now() };
  items = items.some((t) => t.id === id) ? items.map((t) => (t.id === id ? next : t)) : [next, ...items].slice(0, 6);
  emit();
  if (kind === "error" && typeof navigator !== "undefined") navigator.vibrate?.(30);
  return id;
}

function dismiss(id?: string) {
  items = id ? items.filter((t) => t.id !== id) : [];
  emit();
}

const messageOf = (e: unknown) => (typeof e === "string" ? e : e instanceof Error ? e.message : "Something went wrong");

export const toast = Object.assign((title: ReactNode, opts?: Options) => push("info", title, opts), {
  success: (title: ReactNode, opts?: Options) => push("success", title, opts),
  info: (title: ReactNode, opts?: Options) => push("info", title, opts),
  loading: (title: ReactNode, opts?: Options) => push("loading", title, opts),
  error: (e: unknown, opts?: Options) => push("error", messageOf(e), opts),
  dismiss,
  async promise<T>(p: Promise<T>, m: { loading: ReactNode; success: ReactNode | ((v: T) => ReactNode); error?: ReactNode | ((e: unknown) => ReactNode) }, opts?: Options) {
    const id = push("loading", m.loading, opts);
    try {
      const v = await p;
      push("success", typeof m.success === "function" ? m.success(v) : m.success, { ...opts, id });
      return v;
    } catch (e) {
      push("error", m.error === undefined ? messageOf(e) : typeof m.error === "function" ? m.error(e) : m.error, { ...opts, id });
      throw e;
    }
  },
});

/* ───────────── visuals ─────────────
   A compact white card that floats (shadow-pop), with a small line icon in the status colour.
   Emoji passed by callers stay content-only: they show in place of the icon for `celebrate` moments. */

const KIND: Record<Exclude<Kind, "loading">, { icon: IconName; tint: string }> = {
  success: { icon: "check", tint: "bg-success-soft text-success" },
  error: { icon: "alert", tint: "bg-danger-soft text-danger" },
  info: { icon: "info", tint: "bg-info-soft text-info" },
};

function Mark({ t }: { t: Item }) {
  if (t.kind === "loading")
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-md bg-subtle">
        <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-line-strong border-t-ink" />
      </span>
    );
  if (t.celebrate && t.emoji)
    return (
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-md bg-accent-soft text-lg leading-none">
        {t.emoji}
      </span>
    );
  const k = KIND[t.kind];
  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-md ${k.tint}`}>
      <LineIcon name={k.icon} size={17} strokeWidth={2} />
    </span>
  );
}

/* Phones show toasts at the top, under the header, so they never cover a sticky action bar
   (Pay, I'm in, Register) at the bottom of the screen. Desktop keeps them bottom-right. */
const WIDE = "(min-width: 768px)";
const subscribeWide = (cb: () => void) => {
  const m = window.matchMedia(WIDE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const useWide = () => useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);

function ToastCard({ t, index, expanded, onHover, top }: { t: Item; index: number; expanded: boolean; onHover: (h: boolean) => void; top: boolean }) {
  const reduce = useReducedMotion();
  const ms = t.duration ?? DEFAULT_MS[t.kind];
  const [paused, setPaused] = useState(false);
  const left = useRef(ms);
  const started = useRef(0);

  // auto-dismiss timer that pauses while hovered / stack expanded
  useEffect(() => {
    if (!Number.isFinite(ms)) return;
    if (paused || expanded) return;
    started.current = Date.now();
    const id = setTimeout(() => dismiss(t.id), left.current);
    return () => {
      clearTimeout(id);
      left.current -= Date.now() - started.current;
    };
  }, [paused, expanded, ms, t.id, t.createdAt]);

  // collapsed stack: older cards peek out behind the newest one; hovering fans them out
  const dir = top ? 1 : -1;
  const y = (expanded ? index * 72 : index * 10) * dir;
  const scale = expanded ? 1 : 1 - index * 0.04;
  const hidden = index >= MAX_VISIBLE;

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (Math.abs(info.offset.x) > 90 || Math.abs(info.velocity.x) > 600 || info.offset.y > 60) dismiss(t.id);
  };

  return (
    <motion.li
      layout={!reduce}
      role={t.kind === "error" ? "alert" : "status"}
      aria-live={t.kind === "error" ? "assertive" : "polite"}
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16 * dir, scale: 0.98 }}
      animate={{ opacity: hidden ? 0 : 1, y, scale, zIndex: 100 - index }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
      transition={{ type: "spring", stiffness: 500, damping: 40 }}
      drag={index === 0 || expanded ? "x" : false}
      dragSnapToOrigin
      dragElastic={0.5}
      onDragEnd={onDragEnd}
      onMouseEnter={() => {
        setPaused(true);
        onHover(true);
      }}
      onMouseLeave={() => {
        setPaused(false);
        onHover(false);
      }}
      style={{ pointerEvents: hidden ? "none" : "auto", transformOrigin: top ? "top center" : "bottom center" }}
      className={`absolute right-0 w-full touch-pan-y select-none ${top ? "top-0" : "bottom-0"}`}
    >
      <div className="flex items-start gap-3 rounded-lg border border-line bg-surface py-2.5 pl-2.5 pr-1.5 text-ink shadow-pop">
        <Mark t={t} />
        <div className="min-w-0 flex-1 self-center py-0.5">
          <p className="text-sm font-semibold leading-snug">{t.title}</p>
          {t.description && <p className="mt-0.5 text-sm leading-snug text-ink-2">{t.description}</p>}
        </div>
        {t.action && (
          <button
            onClick={() => {
              t.action!.onClick();
              dismiss(t.id);
            }}
            className="btn-secondary btn-sm shrink-0 self-center"
          >
            {t.action.label}
          </button>
        )}
        <button onClick={() => dismiss(t.id)} aria-label="Dismiss" className="btn-icon size-8 shrink-0 text-ink-3">
          <LineIcon name="x" size={16} />
        </button>
      </div>
    </motion.li>
  );
}

export function Toaster() {
  const list = useSyncExternalStore(subscribe, () => items, () => items);
  const [hovered, setHovered] = useState(false);
  const expanded = hovered && list.length > 1;
  const top = !useWide();

  return (
    // phones: top-centre under the header (never over bottom action bars); desktop: bottom-right
    <section
      aria-label="Notifications"
      className="pointer-events-none fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top)+0.5rem)] z-[200] flex justify-center px-3 md:inset-x-auto md:bottom-6 md:right-6 md:top-auto md:w-[380px] md:px-0"
    >
      <ol className="pointer-events-auto relative h-0 w-full max-w-[380px]" onMouseLeave={() => setHovered(false)}>
        <AnimatePresence initial={false}>
          {list.map((t, i) => (
            <ToastCard key={t.id} t={t} index={i} expanded={expanded} top={top} onHover={(h) => h && setHovered(true)} />
          ))}
        </AnimatePresence>
      </ol>
    </section>
  );
}
