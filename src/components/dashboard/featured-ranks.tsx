import type { StandingsViewRow } from "@/lib/analytics/display";
import { initialsFromName } from "@/lib/analytics/display";
import { cn } from "@/lib/utils";

const PODIUM = [
  { place: 2, ring: "ring-[#22d3ee]", bar: "bg-[#22d3ee]", badge: "bg-[#22d3ee]" },
  { place: 1, ring: "ring-[#f5c542]", bar: "bg-[#f5c542]", badge: "bg-[#f5c542]" },
  { place: 3, ring: "ring-[#fb7185]", bar: "bg-[#fb7185]", badge: "bg-[#fb7185]" },
] as const;

export function FeaturedRanks({ rows }: { rows: StandingsViewRow[] }) {
  const lead = rows[0]?.arrivals ?? 0;

  return (
    <section className="px-8 pt-4 pb-2">
      <div className="grid grid-cols-3 items-end gap-3">
        {PODIUM.map((slot) => {
          const row = rows[slot.place - 1] ?? null;
          const featured = slot.place === 1;
          const width = row && lead > 0 ? Math.max(18, Math.round((row.arrivals / lead) * 100)) : 18;
          return (
            <div key={slot.place} className={cn("text-center", featured && "-translate-y-3")}>
              {featured ? (
                <p className="mb-1 text-[18px] text-[#f5c542]" aria-hidden>
                  ♛
                </p>
              ) : (
                <span className="mb-1 block h-[18px]" />
              )}
              <div className="relative mx-auto w-fit">
                <span
                  className={cn(
                    "flex items-center justify-center rounded-full font-semibold text-white ring-4",
                    slot.ring,
                    featured ? "size-[88px] text-[22px] bg-[#f59e0b]" : "size-[72px] text-[18px] bg-slate-400",
                    !featured && slot.place === 2 && "bg-[#38bdf8]",
                    !featured && slot.place === 3 && "bg-[#fb7185]",
                  )}
                >
                  {row ? initialsFromName(row.stageName) : "—"}
                </span>
                <span
                  className={cn(
                    "absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-900",
                    slot.badge,
                  )}
                >
                  {row ? row.hired : "—"}
                </span>
              </div>
              <p className="mt-3 truncate text-[14px] font-semibold text-slate-800">{row ? row.stageName : "—"}</p>
              <p className="truncate text-[12px] text-slate-400">{row ? row.realName : "Unoccupied"}</p>
              <div className="mx-auto mt-3 h-1.5 w-[72%] overflow-hidden rounded-full bg-slate-100">
                <div className={cn("h-full rounded-full", slot.bar)} style={{ width: `${width}%` }} />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
