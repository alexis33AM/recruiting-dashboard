import type { AnalyticsDataAccess } from "@/lib/analytics/data-access";
import { buildRosterPreviewBoard, ROSTER_PREVIEW_PREVIOUS, ROSTER_PREVIEW_RECRUITERS } from "@/lib/analytics/roster-preview";
import { DRUG_TEST_FIRST_LOAD_BONUS_USD } from "@/lib/recruiting/bonus";
import { getOrganizationTimezone } from "@/lib/config/organization";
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
      const current = input.end < input.earnedAsOf ? ROSTER_PREVIEW_PREVIOUS : ROSTER_PREVIEW_RECRUITERS;
      const previous = current === ROSTER_PREVIEW_RECRUITERS ? ROSTER_PREVIEW_PREVIOUS : ROSTER_PREVIEW_RECRUITERS;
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
      return buildRosterPreviewBoard(input).trends;
    },

    async loadOrgReport(input) {
      const current = input.end < input.earnedAsOf ? ROSTER_PREVIEW_PREVIOUS : ROSTER_PREVIEW_RECRUITERS;
      const previous = current === ROSTER_PREVIEW_RECRUITERS ? ROSTER_PREVIEW_PREVIOUS : ROSTER_PREVIEW_RECRUITERS;
      return buildLocalOrgReport(current, previous);
    },

    async loadOfficeDailyTrends() {
      return { points: [] };
    },

    async loadCompetition() {
      const snapshot = buildRosterPreviewBoard({
        start: "2026-01-01",
        end: "2026-01-31",
        previousStart: "2025-12-01",
        previousEnd: "2025-12-31",
      }).competition;
      return {
        today: snapshot.today,
        last7: snapshot.last7,
        streaks: Object.entries(snapshot.streaks).map(([recruiterId, hiredDays]) => ({ recruiterId, hiredDays })),
        personalBest: Object.values(snapshot.personalBest),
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
