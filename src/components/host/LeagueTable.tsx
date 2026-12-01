"use client";

import type { StandingRow } from "@/lib/host";

/** Points table. Compact enough for a 360px phone without cutting team names: names wrap, numbers stay narrow. */
export function LeagueTable({ rows }: { rows: StandingRow[] }) {
  const num = "px-1 text-center sm:px-3";
  return (
    <div className="panel overflow-hidden">
      <table className="data-table">
        <caption className="sr-only">Points table: played, won, drawn, lost, point difference and points</caption>
        <thead>
          <tr className="bg-subtle/60">
            <th scope="col" className="w-8 !pl-3 !pr-1 sm:w-10 sm:!pl-4">
              #
            </th>
            <th scope="col" className="!px-1 sm:!px-3">
              Team
            </th>
            <th scope="col" className={`${num} w-7 sm:w-12`}>
              <abbr title="Played" className="no-underline">P</abbr>
            </th>
            <th scope="col" className={`${num} w-7 sm:w-12`}>
              <abbr title="Won" className="no-underline">W</abbr>
            </th>
            <th scope="col" className={`${num} w-7 sm:w-12`}>
              <abbr title="Drawn" className="no-underline">D</abbr>
            </th>
            <th scope="col" className={`${num} w-7 sm:w-12`}>
              <abbr title="Lost" className="no-underline">L</abbr>
            </th>
            <th scope="col" className={`${num} w-9 sm:w-14`}>
              <abbr title="Point difference" className="no-underline">+/-</abbr>
            </th>
            <th scope="col" className="w-10 !pl-1 !pr-3 text-right sm:w-14 sm:!pr-4">
              Pts
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.team}>
              <td className="!pl-3 !pr-1 sm:!pl-4">
                <span className={`grid size-6 place-items-center rounded-sm text-xs font-semibold ${i === 0 ? "bg-accent-soft text-accent-ink" : "text-ink-3"}`}>{i + 1}</span>
              </td>
              <th scope="row" className="!border-b !px-1 !py-2.5 text-left text-sm font-semibold leading-snug text-ink [overflow-wrap:anywhere] sm:!px-3">
                {r.name}
              </th>
              <td className={`${num} text-ink-2`}>{r.p}</td>
              <td className={`${num} text-ink-2`}>{r.w}</td>
              <td className={`${num} text-ink-2`}>{r.d}</td>
              <td className={`${num} text-ink-2`}>{r.l}</td>
              <td className={`${num} ${r.diff > 0 ? "text-success" : r.diff < 0 ? "text-danger" : "text-ink-2"}`}>{r.diff > 0 ? `+${r.diff}` : r.diff}</td>
              <td className="!pl-1 !pr-3 text-right text-base font-semibold text-ink sm:!pr-4">{r.pts}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
