"use client";

import { PERIOD_PRESET_LABELS, formatPeriodRange } from "@/lib/analytics/format";
import { buildManagerStandings, buildTeamLeaderStandings } from "@/lib/analytics/org-standings";
import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";
import type { OrgAnalyticsReport } from "@/lib/analytics/types";

import { OfficeMatchup } from "@/components/dashboard/office-matchup";
import { ManagerLeague, TeamLeaderLeague } from "@/components/dashboard/org-leagues";

export function OrganizationStandings({
  report,
  preset,
  start,
  end,
}: {
  report: OrgAnalyticsReport | null;
  preset: AnalyticsPeriodPreset;
  start: string;
  end: string;
}) {
  const teamLeaders = report ? buildTeamLeaderStandings(report.teamLeaders) : [];
  const managers = report ? buildManagerStandings(report.managers) : [];
  const offices = report?.offices ?? [];
  const periodLabel = `${PERIOD_PRESET_LABELS[preset]} · ${formatPeriodRange(start, end)}`;

  return (
    <section className="border-t border-white/8">
      <div className="py-6">
        <OfficeMatchup offices={offices} periodLabel={periodLabel} />
      </div>
      <div className="border-t border-white/8 py-6">
        <TeamLeaderLeague rows={teamLeaders} />
      </div>
      <div className="border-t border-white/8 py-6">
        <ManagerLeague rows={managers} />
      </div>
    </section>
  );
}
