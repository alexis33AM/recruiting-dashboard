"use client";

import { useState, type CSSProperties } from "react";

import {
  buildOfficeStandings,
  orgChallengerLead,
  orgGapToAhead,
  type OfficeStandingRow,
} from "@/lib/analytics/org-standings";
import { gapAmountLine } from "@/lib/analytics/race-copy";
import { gapToPlaceAheadMetrics } from "@/lib/analytics/standings";
import type { OfficeOrgRow } from "@/lib/analytics/types";
import { CountUp, Reveal } from "@/components/dashboard/reveal";
import { cn } from "@/lib/utils";

export function OfficeMatchup({
  offices,
  periodLabel,
}: {
  offices: OfficeOrgRow[];
  periodLabel: string;
}) {
  const rows = buildOfficeStandings(offices);
  const [hoveredId, setHovered] = useState<string | null>(null);
  const nis = rows.find((row) => row.code === "nis") ?? null;
  const belgrade = rows.find((row) => row.code === "belgrade") ?? null;

  if (!nis && !belgrade) {
    return (
      <p className="px-5 text-[13px] text-white/40 sm:px-8">
        Offices appear here once recruiters are assigned to Niš or Belgrade.
      </p>
    );
  }

  const leader = rows[0] ?? null;
  const challenger = rows[1] ?? null;
  const hovered = rows.find((row) => row.officeId === hoveredId) ?? null;
  const focus = hovered ?? challenger ?? leader;
  const level = !leader || !challenger || gapToPlaceAheadMetrics(challenger, leader) === null;

  const total = Math.max((belgrade?.arrivals ?? 0) + (nis?.arrivals ?? 0), 1);

  return (
    <Reveal className="org-match">
    <div className="px-5 sm:px-8" onMouseLeave={() => setHovered(null)}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-[13px] text-white/50">Office match</h3>
        <p className="text-[13px] text-white/40">{periodLabel}</p>
      </div>
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-x-8">
        {belgrade ? (
          <OfficeSide
            row={belgrade}
            active={hovered?.officeId === belgrade.officeId}
            trailing={!level && belgrade.rank !== 1}
            onHover={() => setHovered(belgrade.officeId)}
          />
        ) : (
          <div />
        )}
        <GapCell focus={focus} leader={leader} challenger={challenger} />
        {nis ? (
          <OfficeSide
            row={nis}
            align="right"
            active={hovered?.officeId === nis.officeId}
            trailing={!level && nis.rank !== 1}
            onHover={() => setHovered(nis.officeId)}
          />
        ) : (
          <div />
        )}
      </div>
      <div
        className="relative mt-5 h-[7px] overflow-hidden rounded-full bg-white/[0.06]"
        role="img"
        aria-label={`Arrivals split, Belgrade ${belgrade?.arrivals ?? 0}, Niš ${nis?.arrivals ?? 0}`}
      >
        {belgrade ? (
          <OfficeShare row={belgrade} level={level} total={total} side="left" />
        ) : null}
        {nis ? <OfficeShare row={nis} level={level} total={total} side="right" /> : null}
      </div>
      <p className="org-line mt-3 min-h-[22px] text-[14px] text-white/80">{raceLine(focus, leader, challenger)}</p>
    </div>
    </Reveal>
  );
}

function OfficeShare({
  row,
  level,
  total,
  side,
}: {
  row: OfficeStandingRow;
  level: boolean;
  total: number;
  side: "left" | "right";
}) {
  const leading = !level && row.rank === 1;
  const share = `${(Math.max(row.arrivals, 1) / total) * 100}%`;
  return (
    <div
      className={cn(
        "org-fill absolute inset-y-0 rounded-full",
        side === "left" ? "left-0" : "right-0",
        leading ? "bg-[#ff7a18]" : level ? "bg-white/35" : "bg-white/20",
      )}
      style={{ "--w": share } as CSSProperties}
    />
  );
}

function OfficeSide({
  row,
  align = "left",
  active,
  trailing,
  onHover,
}: {
  row: OfficeStandingRow;
  align?: "left" | "right";
  active: boolean;
  trailing: boolean;
  onHover: () => void;
}) {
  const quiet = trailing && !active;
  return (
    <article onMouseEnter={onHover} className={cn("min-w-0 cursor-pointer", align === "right" && "text-right")}>
      <p
        className={cn(
          "text-[15px] transition-colors duration-200 ease-out motion-reduce:transition-none",
          quiet ? "text-white/35" : "text-white",
        )}
      >
        {row.name}
      </p>
      <p
        className={cn(
          "mt-1 text-[36px] leading-none font-semibold tracking-tight tabular-nums transition-colors duration-200 ease-out motion-reduce:transition-none",
          quiet ? "text-white/40" : "text-white",
        )}
      >
        <CountUp value={row.arrivals} />
      </p>
      <p
        className={cn(
          "mt-2 text-[13px] transition-colors duration-200 ease-out motion-reduce:transition-none",
          quiet ? "text-white/30" : "text-white/50",
        )}
      >
        {row.hired} hired
        <span className={cn("mx-1.5", quiet ? "text-white/15" : "text-white/20")}>·</span>
        {row.paid} paid
      </p>
      <p
        className={cn(
          "mt-0.5 text-[12px] transition-colors duration-200 ease-out motion-reduce:transition-none",
          quiet ? "text-white/25" : "text-white/35",
        )}
      >
        {officeDetail(row)}
      </p>
    </article>
  );
}

function GapCell({
  focus,
  leader,
  challenger,
}: {
  focus: OfficeStandingRow | null;
  leader: OfficeStandingRow | null;
  challenger: OfficeStandingRow | null;
}) {
  const gap = focusGap(focus, leader, challenger);
  return (
    <div className="px-2 text-center">
      <p className="text-[15px] text-white/40">{gapLabel(gap?.metric)}</p>
      <p className="mt-1 text-[36px] leading-none font-semibold tracking-tight text-white tabular-nums">
        <CountUp value={gap?.amount ?? 0} />
      </p>
      <p className="mt-2 text-[13px] text-white/45">{gap ? (focus?.rank === 1 ? "Lead" : "Behind") : "Level"}</p>
    </div>
  );
}

function gapLabel(metric: "arrivals" | "hired" | "paid" | undefined): string {
  if (metric === "hired") {
    return "Hired";
  }
  if (metric === "paid") {
    return "Paid";
  }
  return "Arrivals";
}

function officeDetail(row: OfficeStandingRow): string {
  return [
    `${row.recruiterCount} ${row.recruiterCount === 1 ? "recruiter" : "recruiters"}`,
    `${row.teamLeaderCount} ${row.teamLeaderCount === 1 ? "team leader" : "team leaders"}`,
  ].join(" · ");
}

function focusGap(focus: OfficeStandingRow | null, leader: OfficeStandingRow | null, challenger: OfficeStandingRow | null) {
  if (!focus || !leader) {
    return null;
  }
  if (focus.rank === 1) {
    return orgChallengerLead(focus, challenger ? [focus, challenger] : [focus]);
  }
  return orgGapToAhead(focus, [leader, focus]);
}

function raceLine(focus: OfficeStandingRow | null, leader: OfficeStandingRow | null, challenger: OfficeStandingRow | null): string {
  const gap = focusGap(focus, leader, challenger);
  if (!focus || !leader || !gap) {
    return focus && leader ? `${focus.name} is level with ${leader.name}` : "";
  }
  if (focus.rank === 1) {
    return `${focus.name} leads by ${gapAmountLine(gap)}`;
  }
  return `${focus.name} needs ${gapAmountLine(gap)} to take the office`;
}
