import type { AnalyticsDataAccess } from "@/lib/analytics/data-access";
import type { DailyTrends, RecruiterPerformanceRow } from "@/lib/analytics/types";
import { DRUG_TEST_FIRST_LOAD_BONUS_USD } from "@/lib/recruiting/bonus";
import { getOrganizationTimezone } from "@/lib/config/organization";
import { addCalendarDays } from "@/lib/dates";
import { inclusiveDayCount } from "@/lib/analytics/periods";
import { resolvePaidOutcome } from "@/lib/metrics/paid-policy";
import { getLocalRecruitingAccess } from "@/lib/recruiting/local-store";
import { buildLocalOrgReport, RECRUITER_ORG_ASSIGNMENTS } from "@/lib/recruiting/organization";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";
import { recruiterPreviewId } from "@/lib/analytics/roster-preview";
import { hydrateSharedState } from "@/lib/slack/shared-store";

function bonusSummary(rows: RecruiterPerformanceRow[]) {
  return {
    count: rows.reduce((sum, row) => sum + row.drugTestFirstLoadBonuses, 0),
    earnedUsd: rows.reduce((sum, row) => sum + row.bonusEarnedUsd, 0),
  };
}

function inRange(date: string | null, start: string, end: string): boolean {
  return Boolean(date && date >= start && date <= end);
}

function blankRows(): RecruiterPerformanceRow[] {
  return RECRUITER_ROSTER.map((person) => ({
    recruiterId: recruiterPreviewId(person.stageName),
    stageName: person.stageName,
    realName: person.realName,
    isActive: true,
    arrivals: 0,
    hired: 0,
    paid: 0,
    drugTestFirstLoadBonuses: 0,
    bonusEarnedUsd: 0,
  }));
}

function livePerformance(start: string, end: string): RecruiterPerformanceRow[] {
  const access = getLocalRecruitingAccess();
  const rows = blankRows();
  const byId = new Map(rows.map((row) => [row.recruiterId, row]));
  for (const record of access.records) {
    const row = byId.get(record.recruiter_id);
    if (!row) continue;
    if (inRange(record.arrived_on, start, end)) row.arrivals += 1;
    if (inRange(record.hired_on, start, end)) row.hired += 1;
    const ended = access.episodes
      .filter((episode) => episode.driver_record_id === record.id && episode.ended_on)
      .map((episode) => episode.ended_on)
      .sort()
      .at(-1);
    const open = access.episodes.some((episode) => episode.driver_record_id === record.id && episode.ended_on === null);
    const paid = resolvePaidOutcome({
      hiredOn: record.hired_on,
      employmentEndedOn: open ? null : (ended ?? null),
      asOf: end,
    });
    if (paid.status === "paid" && inRange(paid.paidOn, start, end)) row.paid += 1;
  }
  for (const bonus of access.milestones) {
    if (!inRange(bonus.occurred_on, start, end)) continue;
    const row = byId.get(bonus.recruiter_id);
    if (!row) continue;
    row.drugTestFirstLoadBonuses += 1;
    row.bonusEarnedUsd += bonus.amount_usd;
  }
  return rows;
}

function activeHeadcount(): number {
  const access = getLocalRecruitingAccess();
  return access.records.filter(
    (record) =>
      record.hired_on !== null &&
      access.episodes.some((episode) => episode.driver_record_id === record.id && episode.ended_on === null),
  ).length;
}

function kpisFrom(
  current: RecruiterPerformanceRow[],
  previous: RecruiterPerformanceRow[],
  activeCurrent: number,
  activePrevious: number,
) {
  const sum = (rows: RecruiterPerformanceRow[], key: "arrivals" | "hired" | "paid") =>
    rows.reduce((total, row) => total + row[key], 0);
  return {
    activeDrivers: { current: activeCurrent, previous: activePrevious },
    arrivals: { current: sum(current, "arrivals"), previous: sum(previous, "arrivals") },
    hired: { current: sum(current, "hired"), previous: sum(previous, "hired") },
    paid: { current: sum(current, "paid"), previous: sum(previous, "paid") },
  };
}

function liveTrends(input: { start: string; end: string; previousStart: string; previousEnd: string }): DailyTrends {
  const access = getLocalRecruitingAccess();
  const currentDays = inclusiveDayCount(input.start, input.end);
  const previousDays = inclusiveDayCount(input.previousStart, input.previousEnd);
  const length = Math.max(currentDays, previousDays);
  const countOn = (date: string | null, field: "arrived_on" | "hired_on") =>
    date ? access.records.filter((record) => record[field] === date).length : 0;
  return {
    points: Array.from({ length }, (_, dayIndex) => {
      const currentDate = dayIndex < currentDays ? addCalendarDays(input.start, dayIndex) : null;
      const previousDate = dayIndex < previousDays ? addCalendarDays(input.previousStart, dayIndex) : null;
      return {
        dayIndex,
        currentDate,
        previousDate,
        arrivalsCurrent: countOn(currentDate, "arrived_on"),
        arrivalsPrevious: countOn(previousDate, "arrived_on"),
        hiredCurrent: countOn(currentDate, "hired_on"),
        hiredPrevious: countOn(previousDate, "hired_on"),
      };
    }),
  };
}

export function createLocalAnalyticsAccess(): AnalyticsDataAccess {
  return {
    async loadTimezone() {
      return getOrganizationTimezone();
    },

    async loadReport(input) {
      await hydrateSharedState();
      const current = livePerformance(input.start, input.end);
      const previous = livePerformance(input.previousStart, input.previousEnd);
      const currentBonus = bonusSummary(current);
      const previousBonus = bonusSummary(previous);
      return {
        kpis: kpisFrom(current, previous, activeHeadcount(), activeHeadcount()),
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
      await hydrateSharedState();
      return liveTrends(input);
    },

    async loadOrgReport(input) {
      await hydrateSharedState();
      return buildLocalOrgReport(
        livePerformance(input.start, input.end),
        livePerformance(input.previousStart, input.previousEnd),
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
