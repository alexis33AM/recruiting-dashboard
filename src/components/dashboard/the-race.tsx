"use client";

import { scoutRaceLines } from "@/lib/analytics/race-copy";
import { buildScoutView } from "@/lib/analytics/scout";
import type { StandingsViewRow } from "@/lib/analytics/display";

export function TheRace({ rows, recruiterId }: { rows: StandingsViewRow[]; recruiterId: string | null }) {
  const view = recruiterId ? buildScoutView(rows, recruiterId) : null;
  if (!view) {
    return null;
  }

  const you = view.you;
  const lines = scoutRaceLines(view);

  return (
    <section className="sticky top-0 z-30 border-b border-white/8 bg-[#121624]/94 px-5 py-3 backdrop-blur-md sm:px-8">
      <p className="text-[11px] font-medium tracking-[0.16em] text-white/40">THE RACE</p>
      <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="min-w-0 truncate text-[16px] font-semibold text-white">
          #{you.rank} {you.stageName}
          {you.realName ? <span className="font-normal text-white/45"> · {you.realName}</span> : null}
        </p>
        <p className="min-w-0 truncate text-[13px] tabular-nums text-white/75">
          {you.hired} Hired
          {lines.map((line) => (
            <span key={line}>
              <span className="mx-2 text-white/25">·</span>
              {line}
            </span>
          ))}
        </p>
      </div>
    </section>
  );
}
