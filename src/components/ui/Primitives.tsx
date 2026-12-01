"use client";

import { useRef, type KeyboardEvent, type ReactNode } from "react";
import { assetUrl, type Business } from "@/lib/api";
import { Icon, type IconName } from "./Icon";

/* Shared building blocks. Styling lives in globals.css (.page-title, .segmented, .panel, …);
   these components add structure and behaviour. */

/** Page heading: optional breadcrumb/eyebrow, title, one-line description and actions on the right. */
export function PageHeader({ eyebrow, title, description, actions, className = "" }: { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <header className={`flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between ${className}`}>
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-1">{eyebrow}</p>}
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Section heading inside a page. */
export function SectionHeader({ title, description, action, id }: { title: ReactNode; description?: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 id={id} className="section-title">{title}</h2>
        {description && <p className="section-desc">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** Segmented tabs with arrow-key navigation (roving focus), for switching views inside a page. */
export function Segmented<T extends string>({ options, value, onChange, label, className = "" }: { options: { value: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; label: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    const i = options.findIndex((o) => o.value === value);
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? options.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const n = (next + options.length) % options.length;
    onChange(options[n].value);
    (ref.current?.children[n] as HTMLElement | undefined)?.focus();
  };
  return (
    <div ref={ref} role="tablist" aria-label={label} className={`segmented ${className}`} onKeyDown={onKey}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.label}
          {o.count !== undefined && <span className="tabular-nums text-ink-3">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Calm empty state: icon, one line of what's missing, one line of what to do, one action. */
export function EmptyState({ icon = "inbox", title, body, action, className = "" }: { icon?: IconName; title: ReactNode; body?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col items-center rounded-lg border border-dashed border-line-strong px-6 py-10 text-center ${className}`}>
      <span className="grid size-10 place-items-center rounded-md bg-subtle text-ink-3"><Icon name={icon} size={20} /></span>
      <p className="mt-3 font-semibold text-ink">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-ink-3">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Inline error with a retry. */
export function ErrorState({ message = "Something went wrong.", onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3 rounded-lg border border-danger/20 bg-danger-soft px-4 py-3 text-sm text-danger">
      <span className="flex items-center gap-2"><Icon name="alert" size={16} />{message}</span>
      {onRetry && <button onClick={onRetry} className="btn-secondary btn-sm">Try again</button>}
    </div>
  );
}

/** A business's own mark: its cover photo, or its emoji on a soft tint of its theme colour. */
export function BizAvatar({ b, size = 44, className = "" }: { b: Pick<Business, "emoji" | "theme"> & { photo?: string; name?: string }; size?: number; className?: string }) {
  const style = { width: size, height: size, borderRadius: Math.round(size * 0.22) };
  if (b.photo)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={assetUrl(b.photo)} alt="" style={style} className={`shrink-0 border border-line object-cover ${className}`} />
    );
  return (
    <span aria-hidden style={{ ...style, background: `${b.theme.from}1f`, fontSize: size * 0.5 }} className={`grid shrink-0 place-items-center leading-none ${className}`}>
      {b.emoji}
    </span>
  );
}

/** Small "label · value" line used in detail panels. */
export function Meta({ icon, children, className = "" }: { icon: IconName; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm text-ink-2 ${className}`}>
      <Icon name={icon} size={15} className="text-ink-3" />
      {children}
    </span>
  );
}

export function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const n = Math.round(value);
  return (
    <span role="img" className="inline-flex items-center gap-0.5" aria-label={`${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="star" size={size} strokeWidth={1.5} fill={i <= n ? "currentColor" : undefined} className={i <= n ? "text-accent" : "text-line-strong"} />
      ))}
    </span>
  );
}
