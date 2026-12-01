"use client";

import { useEffect, useState } from "react";

const parts = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
};

/** Time left until `to`. Compact ("03d 04h 12m") inline in rows; the full version is a quiet four-cell readout.
    Inherits the text colour of where it's placed; digits are tabular so nothing jiggles as they tick. */
export function Countdown({ to, compact = false }: { to: string; compact?: boolean }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, compact ? 30_000 : 1000);
    return () => clearInterval(id);
  }, [compact]);
  if (now === null) return <span className="invisible tabular-nums">{compact ? "00d 00h 00m" : "00 days"}</span>;
  const p = parts(new Date(to).getTime() - now);
  const pad = (n: number) => String(n).padStart(2, "0");

  if (compact)
    return (
      <span className="inline-flex gap-1 font-semibold tabular-nums">
        {([[p.d, "d"], [p.h, "h"], [p.m, "m"]] as const).map(([n, l]) => (
          <span key={l}>
            {pad(n)}
            <span className="font-normal">{l}</span>
          </span>
        ))}
      </span>
    );

  const items: [number, string][] = [[p.d, "days"], [p.h, "hours"], [p.m, "min"], [p.s, "sec"]];
  return (
    <span role="timer" aria-label={`${p.d} days ${p.h} hours ${p.m} minutes left`} className="inline-flex items-start gap-4">
      {items.map(([n, l]) => (
        <span key={l} aria-hidden className="flex min-w-[2.5ch] flex-col items-start">
          <span className="text-2xl font-semibold leading-none tracking-tight tabular-nums">{pad(n)}</span>
          <span className="mt-1 text-xs opacity-75">{l}</span>
        </span>
      ))}
    </span>
  );
}
