import { Suspense } from "react";
import type { Metadata } from "next";
import { connection } from "next/server";

import { ConnectionNotice } from "@/components/dashboard/connection-notice";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { OrganizationStandings } from "@/components/dashboard/organization-standings";
import { PerformanceTrends } from "@/components/dashboard/performance-trends";
import { RecruiterStandings } from "@/components/dashboard/recruiter-standings";
import { EMPTY_COMPETITION, type CompetitionSnapshot } from "@/lib/analytics/competition";
import { withDisplayNames } from "@/lib/analytics/display";
import { parseDashboardQuery, resolveDashboardAsOf } from "@/lib/analytics/format";
import { resolveAnalyticsPeriods, type AnalyticsPeriodPreset } from "@/lib/analytics/periods";
import { getAnalyticsService } from "@/lib/analytics/server";
import { hydrateSharedState } from "@/lib/slack/shared-store";
import { buildStandings } from "@/lib/analytics/standings";
import type { AnalyticsKpiSummary, DailyTrendPoint, OrgAnalyticsReport } from "@/lib/analytics/types";
import { BusinessError } from "@/lib/recruiting/errors";
import { recruiterOrgDisplayMaps } from "@/lib/recruiting/organization";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; asOf?: string; start?: string; end?: string }>;
}) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <DashboardBoard searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardBoard({
  searchParams,
}: {
  searchParams: Promise<{ preset?: string; asOf?: string; start?: string; end?: string }>;
}) {
  const params = await searchParams;
  const query = parseDashboardQuery(params);
  const fallbackPeriods = resolveAnalyticsPeriods({
    preset: query.preset,
    asOf: query.asOf ?? resolveDashboardAsOf(undefined).asOf,
    start: query.start,
    end: query.end,
  });

  let notice: { title: string; detail: string } | null = null;
  let standings = withDisplayNames([]);
  let periods = fallbackPeriods;
  let competition: CompetitionSnapshot = EMPTY_COMPETITION;
  let trendKpis: AnalyticsKpiSummary | null = null;
  let trendPoints: DailyTrendPoint[] = [];
  let orgReport: OrgAnalyticsReport = { managers: [], teamLeaders: [], offices: [] };

  try {
    await connection();
    await hydrateSharedState();
    const service = await getAnalyticsService();
    const [report, trends, liveOrg, liveCompetition] = await Promise.all([
      service.getReport(query),
      service.getDailyTrends(query),
      service.getOrgReport(query),
      service.getCompetition(query),
    ]);
    const previousReport = await service.getReport({
      preset: "custom",
      asOf: report.periods.asOf,
      start: report.periods.previousStart,
      end: report.periods.previousEnd,
    });
    periods = { ...report.periods, preset: report.periods.preset as AnalyticsPeriodPreset };
    standings = withDisplayNames(
      buildStandings(report.recruiters, previousReport.recruiters, { includeIdle: true }),
      recruiterOrgDisplayMaps(),
    );
    competition = liveCompetition;
    orgReport = liveOrg;
    trendKpis = report.kpis;
    trendPoints = trends.points;
  } catch (error) {
    if (error instanceof BusinessError && error.code === "validation") {
      notice = { title: "Period", detail: "Check the selected reporting period." };
    } else {
      notice = { title: "Dashboard", detail: "Recruiter standings could not be loaded." };
    }
  }

  return (
    <>
      {notice ? <ConnectionNotice title={notice.title} detail={notice.detail} /> : null}
      <div className="rounded-[28px] bg-[#121624]">
        <RecruiterStandings
          rows={standings}
          competition={competition}
          preset={periods.preset as AnalyticsPeriodPreset}
          asOf={periods.asOf}
          start={periods.start}
          end={periods.end}
        />
        <OrganizationStandings
          report={orgReport}
          preset={periods.preset as AnalyticsPeriodPreset}
          start={periods.start}
          end={periods.end}
        />
        <PerformanceTrends
          preset={periods.preset as AnalyticsPeriodPreset}
          start={periods.start}
          end={periods.end}
          previousStart={periods.previousStart}
          previousEnd={periods.previousEnd}
          kpis={trendKpis}
          points={trendPoints}
        />
      </div>
    </>
  );
}
