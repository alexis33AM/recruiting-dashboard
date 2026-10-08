import { EMPTY_COMPETITION, type CompetitionSnapshot, type NamedCount } from "@/lib/analytics/competition";
import { buildExampleDailyTrends } from "@/lib/analytics/example-preview";
import { compareMetric } from "@/lib/analytics/metrics";
import type { AnalyticsKpiSummary, DailyTrends, RecruiterPerformanceRow } from "@/lib/analytics/types";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

function seeded(seed: number): () => number {
  let value = seed | 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) | 0;
    return ((value >>> 0) % 1_000_000) / 1_000_000;
  };
}

export function recruiterPreviewId(stageName: string): string {
  return `preview-${stageName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function rollStats(index: number, salt: number): Pick<
  RecruiterPerformanceRow,
  "arrivals" | "hired" | "paid" | "drugTestFirstLoadBonuses" | "bonusEarnedUsd"
> {
  const rand = seeded(index * 997 + salt * 7919 + 41);
  const quiet = rand() < 0.08;
  const arrivals = quiet ? Math.floor(rand() * 3) : 4 + Math.floor(rand() * 23);
  const hired = Math.min(arrivals, Math.floor(rand() * (arrivals + 1)));
  const paid = Math.min(hired, Math.floor(rand() * (hired + 1)));
  const bonuses = paid === 0 ? 0 : Math.floor(rand() * Math.min(5, paid + 1));
  return {
    arrivals,
    hired,
    paid,
    drugTestFirstLoadBonuses: bonuses,
    bonusEarnedUsd: bonuses * 50,
  };
}

function rowsFor(salt: number): RecruiterPerformanceRow[] {
  return RECRUITER_ROSTER.map((person, index) => ({
    recruiterId: recruiterPreviewId(person.stageName),
    stageName: person.stageName,
    realName: person.realName,
    isActive: true,
    ...rollStats(index, salt),
  }));
}

function countsFrom(
  rows: RecruiterPerformanceRow[],
  metric: "arrivals" | "hired" | "paid",
  take: number,
  scale: number,
): NamedCount[] {
  return [...rows]
    .filter((row) => row[metric] > 0)
    .sort((a, b) => b[metric] - a[metric] || a.stageName.localeCompare(b.stageName))
    .slice(0, take)
    .map((row) => ({
      recruiterId: row.recruiterId,
      fullName: row.stageName,
      count: Math.max(1, Math.round(row[metric] * scale)),
    }));
}

export const ROSTER_PREVIEW_RECRUITERS = rowsFor(1);
export const ROSTER_PREVIEW_PREVIOUS = rowsFor(2);

export function buildRosterPreviewKpis(current: RecruiterPerformanceRow[], previous: RecruiterPerformanceRow[]): AnalyticsKpiSummary {
  const sum = (rows: RecruiterPerformanceRow[], key: "arrivals" | "hired" | "paid") =>
    rows.reduce((total, row) => total + row[key], 0);
  return {
    activeDrivers: compareMetric(sum(current, "paid") * 3 + 18, sum(previous, "paid") * 3 + 14),
    arrivals: compareMetric(sum(current, "arrivals"), sum(previous, "arrivals")),
    hired: compareMetric(sum(current, "hired"), sum(previous, "hired")),
    paid: compareMetric(sum(current, "paid"), sum(previous, "paid")),
  };
}

export function buildRosterPreviewCompetition(current: RecruiterPerformanceRow[]): CompetitionSnapshot {
  const streaks: Record<string, number> = {};
  const personalBest: CompetitionSnapshot["personalBest"] = {};
  current.forEach((row, index) => {
    const rand = seeded(index * 433 + 19);
    const streak = row.hired > 0 && rand() > 0.45 ? 1 + Math.floor(rand() * 6) : 0;
    if (streak > 0) {
      streaks[row.recruiterId] = streak;
    }
    personalBest[row.recruiterId] = {
      recruiterId: row.recruiterId,
      currentHired: row.hired,
      bestHired: Math.max(row.hired, row.hired + Math.floor(rand() * 6)),
      windowDays: 30,
    };
  });
  return {
    ...EMPTY_COMPETITION,
    today: {
      arrivals: countsFrom(current, "arrivals", 10, 0.18),
      hired: countsFrom(current, "hired", 8, 0.16),
    },
    last7: {
      arrivals: countsFrom(current, "arrivals", 41, 0.42),
      hired: countsFrom(current, "hired", 41, 0.38),
      paid: countsFrom(current, "paid", 41, 0.34),
    },
    streaks,
    personalBest,
    assignments: {},
  };
}

export function buildRosterPreviewBoard(periods: {
  start: string;
  end: string;
  previousStart: string;
  previousEnd: string;
}): {
  current: RecruiterPerformanceRow[];
  previous: RecruiterPerformanceRow[];
  kpis: AnalyticsKpiSummary;
  trends: DailyTrends;
  competition: CompetitionSnapshot;
} {
  const current = ROSTER_PREVIEW_RECRUITERS;
  const previous = ROSTER_PREVIEW_PREVIOUS;
  const kpis = buildRosterPreviewKpis(current, previous);
  return {
    current,
    previous,
    kpis,
    trends: buildExampleDailyTrends(periods, kpis),
    competition: buildRosterPreviewCompetition(current),
  };
}
