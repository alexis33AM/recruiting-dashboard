"use client";

import type { StandingsViewRow } from "@/lib/analytics/display";
import { cn } from "@/lib/utils";

import { RankMovement } from "@/components/dashboard/rank-movement";

export function ChartRow({
  row,
  variant,
  active,
  onHover,
  raceLines,
}: {
  row: StandingsViewRow;
  variant: "leader" | "entry";
  active: boolean;
  onHover: (id: string | null) => void;
  raceLines: string[];
}) {
  const leader = variant === "leader";
  const lit = leader || active;
  const isTeamLeader = row.stageName === row.teamLeader;

  return (
    <article
      data-active={active ? "true" : "false"}
      data-standings-id={row.recruiterId}
      onMouseEnter={() => onHover(row.recruiterId)}
      onMouseLeave={(event) => {
        const next = event.relatedTarget;
        if (next instanceof Element && next.closest("[data-standings-id]")) {
          return;
        }
        onHover(null);
      }}
      className={leader ? "chart-row chart-leader relative z-10 text-white" : "chart-row chart-entry text-zinc-100"}
    >
      <div className="flex flex-col items-center justify-center">
        {leader ? (
          <span className="chart-rank-1 text-[40px] leading-none font-black">{row.rank}</span>
        ) : (
          <span className={cn("text-[26px] leading-none font-semibold", lit ? "text-white" : "text-zinc-100")}>{row.rank}</span>
        )}
        <RankMovement movement={row.movement} previousRank={row.previousRank} inverted={lit} />
      </div>
      <div className="min-w-0">
        <p className={cn("truncate text-[16px] font-semibold tracking-tight transition-colors duration-150 ease-out motion-reduce:transition-none", lit ? "text-white" : "text-zinc-100")}>
          {row.stageName}
        </p>
        {row.realName ? (
          <p className={cn("mt-0.5 truncate text-[13px] transition-colors duration-150 ease-out motion-reduce:transition-none", lit ? "text-white/55" : "text-zinc-500")}>
            {row.realName}
          </p>
        ) : null}
        <p className={cn("mt-1 truncate text-[12px] transition-colors duration-150 ease-out motion-reduce:transition-none", lit ? "text-white/45" : "text-zinc-600")}>
          {isTeamLeader ? (
            <>Manager: {row.manager}</>
          ) : (
            <>
              Team Leader: {row.teamLeader}
              <span className="mx-1.5 opacity-50">·</span>
              Manager: {row.manager}
              <span className="mx-1.5 opacity-50">·</span>
              Office: {row.office}
            </>
          )}
        </p>
        <p className={cn("mt-1 min-h-[16px] truncate text-[12px] tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none", lit ? "text-white/80" : "text-zinc-500")}>
          {raceLines.join(" · ")}
        </p>
      </div>
      <dl className="chart-row-metrics">
        <ChartStat label="Arrivals" value={row.arrivals} inverted={lit} />
        <ChartStat label="Hired" value={row.hired} inverted={lit} />
        <ChartStat label="Paid" value={row.paid} inverted={lit} />
        <ChartStat
          label="Drug tests"
          value={row.drugTestFirstLoadBonuses}
          title="Drivers who paid for their own drug test and took it at home. $50 each."
          inverted={lit}
          muted
        />
      </dl>
      <dl className="chart-row-metrics-mobile">
        <ChartStat label="Arrivals" value={row.arrivals} inverted={lit} />
        <ChartStat label="Hired" value={row.hired} inverted={lit} />
        <ChartStat label="Paid" value={row.paid} inverted={lit} />
        <ChartStat
          label="Drug tests"
          value={row.drugTestFirstLoadBonuses}
          title="Drivers who paid for their own drug test and took it at home. $50 each."
          inverted={lit}
          muted
        />
      </dl>
    </article>
  );
}

function ChartStat({
  label,
  value,
  title,
  inverted,
  muted,
}: {
  label: string;
  value: number | string;
  title?: string;
  inverted?: boolean;
  muted?: boolean;
}) {
  return (
    <div className={cn("border-l pl-3", inverted ? "border-white/25" : "border-white/10")} title={title}>
      <dt className={cn("text-[11px] transition-colors duration-150 ease-out motion-reduce:transition-none", inverted ? "text-white/65" : "text-zinc-500")}>{label}</dt>
      <dd
        className={cn(
          "text-[18px] leading-none font-medium tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none",
          inverted ? "text-white" : muted ? "text-zinc-400" : "text-zinc-100",
        )}
      >
        {value}
      </dd>
    </div>
  );
}
