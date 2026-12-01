"use client";

import { roundName, type Match } from "@/lib/host";
import { EmptyState } from "@/components/ui/Primitives";

/* Knockout bracket: one column per round, cards absolutely placed so each
   match sits between the two it came from, joined by connector lines.
   Wider than a phone, so it scrolls sideways inside its own box. */

const COL = 212; // card width
const GAP = 40; // space between columns (connectors live here)
const H = 76; // card height
const SLOT = H + 16; // vertical space per round-1 match
const HEAD = 32; // room for round headings

const yCenter = (round: number, order: number) => (order + 0.5) * SLOT * 2 ** (round - 1);

function Side({ name, score, win, lost }: { name?: string; score?: number | null; win: boolean; lost: boolean }) {
  return (
    <div className="flex h-[37px] items-center justify-between gap-2 px-3">
      <span className={`flex min-w-0 items-center gap-1.5 text-sm ${win ? "font-semibold text-ink" : lost ? "text-ink-3" : "text-ink"}`} title={name}>
        <span className="truncate">{name ?? "TBD"}</span>
        {win && <span className="sr-only">(winner)</span>}
      </span>
      <span className={`shrink-0 text-sm tabular-nums ${win ? "font-semibold text-ink" : "text-ink-2"}`}>{score ?? ""}</span>
    </div>
  );
}

export function Bracket({ matches, rounds }: { matches: Match[]; rounds: number }) {
  if (!matches.length) return <EmptyState icon="trophy" title="No fixtures yet" body="The bracket appears here once the organiser draws the fixtures." />;
  const firstRound = matches.filter((m) => m.round === 1).length;
  const height = firstRound * SLOT;
  const width = rounds * COL + (rounds - 1) * GAP;
  const byKey = new Map(matches.map((m) => [m._id, m]));

  return (
    <div role="region" aria-label="Knockout bracket, scrolls sideways" tabIndex={0} className="-mx-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
      <div className="relative" style={{ width, height: height + HEAD }}>
        {/* round headings */}
        {Array.from({ length: rounds }, (_, i) => (
          <h3 key={i} className="absolute top-0 text-xs font-semibold uppercase tracking-wider text-ink-3" style={{ left: i * (COL + GAP), width: COL }}>
            {roundName(i + 1, rounds, "knockout")}
          </h3>
        ))}
        <svg aria-hidden className="pointer-events-none absolute left-0" style={{ top: HEAD }} width={width} height={height} fill="none">
          {matches
            .filter((m) => m.nextMatch && byKey.has(m.nextMatch))
            .map((m) => {
              const next = byKey.get(m.nextMatch!)!;
              const x1 = (m.round - 1) * (COL + GAP) + COL;
              const y1 = yCenter(m.round, m.order);
              const x2 = (next.round - 1) * (COL + GAP);
              const y2 = yCenter(next.round, next.order);
              const xm = x1 + GAP / 2;
              const decided = m.status === "done";
              return <path key={m._id} d={`M${x1} ${y1} H${xm} V${y2} H${x2}`} stroke={decided ? "var(--color-accent)" : "var(--color-line-strong)"} strokeWidth={decided ? 2 : 1.25} strokeLinejoin="round" />;
            })}
        </svg>
        {matches.map((m) => {
          const winA = !!m.winner && m.winner._id === m.teamA?._id;
          const winB = !!m.winner && m.winner._id === m.teamB?._id;
          const live = m.status === "live";
          return (
            <div
              key={m._id}
              className={`absolute overflow-hidden rounded-md border bg-surface ${live ? "border-live ring-1 ring-live" : "border-line"}`}
              style={{ left: (m.round - 1) * (COL + GAP), top: HEAD + yCenter(m.round, m.order) - H / 2, width: COL, height: H }}
            >
              {live && (
                <span className="absolute left-3 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-sm bg-success-soft px-1.5 text-[11px] leading-4 font-semibold text-success">
                  <span className="live-dot" aria-hidden /> Live
                </span>
              )}
              <Side name={m.teamA?.name} score={m.scoreA} win={winA} lost={winB} />
              <div className="mx-3 h-px bg-line" />
              {m.bye ? <p className="flex h-[37px] items-center px-3 text-xs text-ink-3">Bye: advances</p> : <Side name={m.teamB?.name} score={m.scoreB} win={winB} lost={winA} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
