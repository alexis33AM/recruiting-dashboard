import type { AnalyticsDataAccess } from "@/lib/analytics/data-access";
import { DRUG_TEST_FIRST_LOAD_BONUS_USD } from "@/lib/recruiting/bonus";
import { getOrganizationTimezone } from "@/lib/config/organization";
import { performanceForRange, trendsForRange } from "@/lib/recruiting/arrival-log";
import { buildLocalOrgReport, RECRUITER_ORG_ASSIGNMENTS } from "@/lib/recruiting/organization";
import type { RecruiterPerformanceRow } from "@/lib/analytics/types";

function bonusSummary(rows: RecruiterPerformanceRow[]) {
  return {
    count: rows.reduce((sum, row) => sum + row.drugTestFirstLoadBonuses, 0),
    earnedUsd: rows.reduce((sum, row) => sum + row.bonusEarnedUsd, 0),
  };
}

function kpisFrom(current: RecruiterPerformanceRow[], previous: RecruiterPerformanceRow[]) {
  const sum = (rows: RecruiterPerformanceRow[], key: "arrivals" | "hired" | "paid") =>
    rows.reduce((total, row) => total + row[key], 0);
  return {
    activeDrivers: { current: sum(current, "paid") * 3 + 18, previous: sum(previous, "paid") * 3 + 14 },
    arrivals: { current: sum(current, "arrivals"), previous: sum(previous, "arrivals") },
    hired: { current: sum(current, "hired"), previous: sum(previous, "hired") },
    paid: { current: sum(current, "paid"), previous: sum(previous, "paid") },
  };
}

export function createLocalAnalyticsAccess(): AnalyticsDataAccess {
  return {
    async loadTimezone() {
      return getOrganizationTimezone();
    },

    async loadReport(input) {
      const current = performanceForRange(input.start, input.end);
      const previous = performanceForRange(input.previousStart, input.previousEnd);
      const currentBonus = bonusSummary(current);
      const previousBonus = bonusSummary(previous);
      return {
        kpis: kpisFrom(current, previous),
        recruiters: current,
        bonus: {
          currentCount: currentBonus.count,
          previousCount: previousBonus.count,
          currentEarnedUsd: currentBonus.earnedUsd,
          previousEarnedUsd: previousBonus.earnedUsd,
          configuredAmountUsd: DRUG_TEST_FIRST_LOAD_BONUS_USD,
        },
      };
    },

    async loadDailyTrends(input) {
      return trendsForRange(input);
    },

    async loadOrgReport(input) {
      return buildLocalOrgReport(
        performanceForRange(input.start, input.end),
        performanceForRange(input.previousStart, input.previousEnd),
      );
    },

    async loadOfficeDailyTrends() {
      return { points: [] };
    },

    async loadCompetition() {
      return {
        today: { arrivals: [], hired: [] },
        last7: { arrivals: [], hired: [], paid: [] },
        streaks: [],
        personalBest: [],
        assignments: RECRUITER_ORG_ASSIGNMENTS.map((row) => ({
          recruiterId: row.recruiterId,
          teamLeaderId: row.teamLeaderId,
          teamLeaderName: row.teamLeaderName,
          managerId: row.managerId,
        })),
      };
    },
  };
}
