"use client";

import { useState } from "react";

import {
  displayManagerName,
  orgChallengerLead,
  orgGapToAhead,
  orgGapToLeader,
  type OrgStandingRow,
} from "@/lib/analytics/org-standings";
import { gapAmountLine, reachPlaceLine } from "@/lib/analytics/race-copy";
import type { ManagerOrgRow, TeamLeaderOrgRow } from "@/lib/analytics/types";
import { cn } from "@/lib/utils";

export function TeamLeaderLeague({ rows }: { rows: OrgStandingRow<TeamLeaderOrgRow>[] }) {
  return (
    <ChaseLadder
      title="Team leaders"
      empty="Team leaders appear after recruiters are assigned."
      rows={rows.map((row) => ({
        id: row.teamLeaderId,
        rank: row.rank,
        title: row.fullName,
        detail: withRealName(row.realName, `${displayManagerName(row.managerName)} · ${plural(row.recruiterCount, "recruiter")}`),
        arrivals: row.arrivals,
        hired: row.hired,
        paid: row.paid,
        callout: chaseCallout(row, rows),
      }))}
    />
  );
}

export function ManagerLeague({ rows }: { rows: OrgStandingRow<ManagerOrgRow>[] }) {
  return (
    <ChaseLadder
      title="Managers"
      empty="Managers appear after recruiters are assigned."
      rows={rows.map((row) => ({
        id: row.managerId,
        rank: row.rank,
        title: row.fullName,
        detail: withRealName(row.realName, `${plural(row.teamLeaderCount, "team leader")} · ${plural(row.recruiterCount, "recruiter")}`),
        arrivals: row.arrivals,
        hired: row.hired,
        paid: row.paid,
        callout: chaseCallout(row, rows),
      }))}
    />
  );
}

type ChaseItem = {
  id: string;
  rank: number;
  title: string;
  detail: string;
  arrivals: number;
  hired: number;
  paid: number;
  callout: string;
};

function ChaseLadder({ title, empty, rows }: { title: string; empty: string; rows: ChaseItem[] }) {
  const [hoveredId, setHovered] = useState<string | null>(null);
  const leader = rows[0] ?? null;
  const focus = rows.find((row) => row.id === hoveredId) ?? leader;

  return (
    <div className="px-5 sm:px-8" onMouseLeave={() => setHovered(null)}>
      <h3 className="text-[13px] text-white/50">{title}</h3>
      {rows.length === 0 || !focus ? (
        <p className="mt-3 text-[13px] text-white/40">{empty}</p>
      ) : (
        <>
          <p className="mt-3 min-h-[22px] text-[15px] text-white/85">{focus.callout}</p>
          <p className="mt-1 text-[12px] text-white/35">
            {focus.hired} hired · {focus.paid} paid
          </p>
          <div className="mt-3 columns-1 gap-x-12 sm:columns-2 xl:columns-3">
            {rows.map((row) => {
              const active = hoveredId === row.id;
              return (
                <article
                  key={row.id}
                  onMouseEnter={() => setHovered(row.id)}
                  className={cn(
                    "grid break-inside-avoid cursor-pointer grid-cols-[1.25rem_minmax(0,1fr)_auto] items-center gap-x-3 border-t border-white/8 py-2 transition-colors duration-150 ease-out motion-reduce:transition-none",
                    active && "bg-white/[0.04]",
                  )}
                >
                  <span className={cn("text-[13px] tabular-nums transition-colors duration-150 ease-out motion-reduce:transition-none", active ? "text-white/55" : "text-white/30")}>
                    {row.rank}
                  </span>
                  <div className="min-w-0">
                    <p className={cn("truncate text-[14px] transition-colors duration-150 ease-out motion-reduce:transition-none", active || row.rank === 1 ? "text-white" : "text-white/75")}>{row.title}</p>
                    <p className={cn("truncate text-[12px] transition-colors duration-150 ease-out motion-reduce:transition-none", active ? "text-white/55" : "text-white/35")}>{row.detail}</p>
                  </div>
                  <p className="text-right text-[14px] text-white tabular-nums">
                    {row.arrivals}
                    <span className="ml-1.5 text-[12px] font-normal text-white/35">arrivals</span>
                  </p>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function chaseCallout<T extends { arrivals: number; hired: number; paid: number; drugTestFirstLoadBonuses: number; fullName: string }>(
  row: OrgStandingRow<T>,
  rows: OrgStandingRow<T>[],
): string {
  if (row.rank === 1) {
    const behind = rows[1];
    const lead = orgChallengerLead(row, rows);
    if (!behind || !lead) {
      return `${row.fullName} leads`;
    }
    return `${row.fullName} leads ${behind.fullName} by ${gapAmountLine(lead)}`;
  }
  const ahead = rows[row.rank - 2];
  const aheadGap = orgGapToAhead(row, rows);
  if (ahead && aheadGap) {
    return `${row.fullName} needs ${gapAmountLine(aheadGap)} to pass ${ahead.fullName}`;
  }
  const leaderGap = orgGapToLeader(row, rows);
  if (leaderGap) {
    return `${row.fullName} · ${reachPlaceLine(leaderGap, 1)}`;
  }
  return `${row.fullName} is level`;
}

function withRealName(realName: string | null | undefined, detail: string): string {
  return realName && realName.trim() !== "" ? `${realName} · ${detail}` : detail;
}

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}
