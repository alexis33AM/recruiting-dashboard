import type { ReactNode } from "react";

import { rankNamedCounts, streakBoard, type NamedCount } from "@/lib/analytics/competition";
import { cn } from "@/lib/utils";

export function ShortRaces({
  todayArrivals,
  todayHired,
  last7Arrivals,
  last7Hired,
  streaks,
  names,
}: {
  todayArrivals: NamedCount[];
  todayHired: NamedCount[];
  last7Arrivals: NamedCount[];
  last7Hired: NamedCount[];
  streaks: Record<string, number>;
  names: { recruiterId: string; fullName: string }[];
}) {
  return (
    <section className="border-t border-white/8 px-5 py-6 sm:px-8">
      <div className="grid items-start gap-y-8 lg:grid-cols-5 lg:gap-x-8">
        <RaceGroup title="Today" columns={2} className="lg:col-span-2">
          <RaceColumn label="Arrivals" rows={todayArrivals} empty="No arrivals today." />
          <RaceColumn label="Hired" rows={todayHired} empty="No hires today." />
        </RaceGroup>
        <RaceGroup title="Last 7 days" columns={3} className="lg:col-span-3">
          <RaceColumn label="Arrivals" rows={last7Arrivals} empty="No arrivals." />
          <RaceColumn label="Hired" rows={last7Hired} empty="No hires." />
          <RaceColumn label="Streak" rows={streakBoard(streaks, names)} empty="No active streaks." unit="d" />
        </RaceGroup>
      </div>
    </section>
  );
}

function RaceGroup({
  title,
  columns,
  className,
  children,
}: {
  title: string;
  columns: 2 | 3;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={className}>
      <h3 className="text-[13px] text-white/50">{title}</h3>
      <div className={cn("mt-3 grid gap-x-8 gap-y-6", columns === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2")}>
        {children}
      </div>
    </div>
  );
}

function RaceColumn({
  label,
  rows,
  empty,
  unit = "",
}: {
  label: string;
  rows: NamedCount[];
  empty: string;
  unit?: string;
}) {
  const ranked = rankNamedCounts(rows).slice(0, 8);
  return (
    <div className="min-w-0">
      <p className="border-b border-white/10 pb-1.5 text-[12px] text-white/40">{label}</p>
      {ranked.length === 0 ? (
        <p className="mt-3 text-[13px] text-white/40">{empty}</p>
      ) : (
        <ol className="mt-1">
          {ranked.map((row) => {
            const lead = row.rank === 1;
            return (
              <li
                key={row.recruiterId}
                className="race-row group grid grid-cols-[1.5rem_minmax(0,1fr)_2.75rem] items-baseline gap-2 py-[5px] text-[13px] transition-colors duration-150 ease-out hover:bg-white/[0.04] motion-reduce:transition-none"
              >
                <span className="text-white/30 tabular-nums transition-colors duration-150 ease-out group-hover:text-white/55 motion-reduce:transition-none">
                  {String(row.rank).padStart(2, "0")}
                </span>
                <span
                  className={cn(
                    "truncate transition-colors duration-150 ease-out group-hover:text-white motion-reduce:transition-none",
                    lead ? "font-medium text-white" : "text-white/75",
                  )}
                >
                  {row.fullName}
                </span>
                <span
                  className={cn(
                    "text-right tabular-nums transition-colors duration-150 ease-out group-hover:text-white motion-reduce:transition-none",
                    lead ? "text-white" : "text-white/50",
                  )}
                >
                  {row.count}
                  {unit}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
