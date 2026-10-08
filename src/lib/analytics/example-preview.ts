import { addCalendarDays } from "@/lib/dates";
import { compareMetric } from "@/lib/analytics/metrics";
import { inclusiveDayCount } from "@/lib/analytics/periods";
import type {
  AnalyticsKpiSummary,
  DailyTrendPoint,
  DailyTrends,
  ManagerOrgRow,
  OfficeDailyTrendPoint,
  OrgAnalyticsReport,
  RecruiterPerformanceRow,
  TeamLeaderOrgRow,
} from "@/lib/analytics/types";

/** Presentation preview only. Replaced automatically when live analytics return rows. */
export const EXAMPLE_STAGE_NAMES: Record<string, string> = {
  "preview-jax": "JAX",
  "preview-kay": "KAY",
  "preview-mike": "MIKE",
  "preview-nova": "NOVA",
  "preview-rex": "REX",
  "preview-skye": "SKYE",
  "preview-tess": "TESS",
  "preview-wren": "WREN",
};

export const EXAMPLE_TEAMS: Record<string, string> = {
  "preview-jax": "Alpha",
  "preview-kay": "Alpha",
  "preview-mike": "Bravo",
  "preview-nova": "Bravo",
  "preview-rex": "Alpha",
  "preview-skye": "Bravo",
  "preview-tess": "Alpha",
  "preview-wren": "Bravo",
};

export const EXAMPLE_TEAM_LEADERS: Record<string, string> = {
  "preview-jax": "Sarah Williams",
  "preview-kay": "Sarah Williams",
  "preview-mike": "David Chen",
  "preview-nova": "David Chen",
  "preview-rex": "Sarah Williams",
  "preview-skye": "David Chen",
  "preview-tess": "Sarah Williams",
  "preview-wren": "David Chen",
};

export const EXAMPLE_MANAGERS: Record<string, string> = {
  "preview-jax": "Michael Brown",
  "preview-kay": "Michael Brown",
  "preview-mike": "Michael Brown",
  "preview-nova": "Michael Brown",
  "preview-rex": "Michael Brown",
  "preview-skye": "Michael Brown",
  "preview-tess": "Michael Brown",
  "preview-wren": "Michael Brown",
};

function person(
  id: string,
  fullName: string,
  arrivals: number,
  hired: number,
  paid: number,
  bonuses: number,
  bonusUsd: number,
): RecruiterPerformanceRow {
  return {
    recruiterId: id,
    stageName: fullName,
    realName: fullName,
    isActive: true,
    arrivals,
    hired,
    paid,
    drugTestFirstLoadBonuses: bonuses,
    bonusEarnedUsd: bonusUsd,
  };
}

export const EXAMPLE_RECRUITERS: RecruiterPerformanceRow[] = [
  person("preview-jax", "John Smith", 24, 18, 15, 3, 150),
  person("preview-kay", "Kayla Johnson", 21, 16, 13, 2, 100),
  person("preview-mike", "Michael Torres", 19, 15, 12, 2, 100),
  person("preview-nova", "Priya Patel", 17, 14, 11, 1, 50),
  person("preview-rex", "Marcus Lee", 16, 12, 10, 1, 50),
  person("preview-skye", "Elena Vargas", 14, 11, 9, 1, 50),
  person("preview-tess", "Tess Nguyen", 12, 9, 7, 0, 0),
  person("preview-wren", "Jordan Blake", 10, 7, 5, 0, 0),
];

export const EXAMPLE_PREVIOUS_RECRUITERS: RecruiterPerformanceRow[] = [
  person("preview-jax", "John Smith", 22, 14, 11, 2, 100),
  person("preview-kay", "Kayla Johnson", 23, 17, 14, 3, 150),
  person("preview-mike", "Michael Torres", 18, 14, 11, 1, 50),
  person("preview-nova", "Priya Patel", 15, 12, 9, 1, 50),
  person("preview-rex", "Marcus Lee", 17, 13, 11, 1, 50),
  person("preview-skye", "Elena Vargas", 11, 8, 6, 0, 0),
  person("preview-tess", "Tess Nguyen", 13, 10, 8, 1, 50),
  person("preview-wren", "Jordan Blake", 9, 6, 4, 0, 0),
];

export const EXAMPLE_KPIS: AnalyticsKpiSummary = {
  activeDrivers: compareMetric(127, 119),
  arrivals: compareMetric(58, 63),
  hired: compareMetric(42, 36),
  paid: compareMetric(31, 27),
};

function spreadTotal(total: number, length: number, phase: number): number[] {
  if (length <= 0) {
    return [];
  }
  if (length === 1) {
    return [total];
  }
  const weights = Array.from({ length }, (_, index) => {
    const t = index / (length - 1);
    return 0.42 + 0.58 * (0.5 + 0.5 * Math.sin((t + phase) * Math.PI * 1.7));
  });
  const weightSum = weights.reduce((sum, value) => sum + value, 0);
  const raw = weights.map((weight) => (weight / weightSum) * total);
  const values = raw.map((value) => Math.floor(value));
  let remainder = total - values.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction);
  for (const item of order) {
    if (remainder <= 0) {
      break;
    }
    const current = values[item.index] ?? 0;
    values[item.index] = current + 1;
    remainder -= 1;
  }
  return values;
}

/** Presentation preview only. Replaced automatically when live daily trends load. */
export function buildExampleDailyTrends(
  periods: {
    start: string;
    end: string;
    previousStart: string;
    previousEnd: string;
  },
  kpis: AnalyticsKpiSummary = EXAMPLE_KPIS,
): DailyTrends {
  const currentDays = inclusiveDayCount(periods.start, periods.end);
  const previousDays = inclusiveDayCount(periods.previousStart, periods.previousEnd);
  const length = Math.max(currentDays, previousDays);
  const arrivalsCurrent = spreadTotal(kpis.arrivals.current, currentDays, 0.08);
  const arrivalsPrevious = spreadTotal(kpis.arrivals.previous, previousDays, 0.31);
  const hiredCurrent = spreadTotal(kpis.hired.current, currentDays, 0.22);
  const hiredPrevious = spreadTotal(kpis.hired.previous, previousDays, 0.44);

  const points: DailyTrendPoint[] = Array.from({ length }, (_, dayIndex) => {
    const inCurrent = dayIndex < currentDays;
    const inPrevious = dayIndex < previousDays;
    return {
      dayIndex,
      currentDate: inCurrent ? addCalendarDays(periods.start, dayIndex) : null,
      previousDate: inPrevious ? addCalendarDays(periods.previousStart, dayIndex) : null,
      arrivalsCurrent: inCurrent ? (arrivalsCurrent[dayIndex] ?? 0) : 0,
      arrivalsPrevious: inPrevious ? (arrivalsPrevious[dayIndex] ?? 0) : 0,
      hiredCurrent: inCurrent ? (hiredCurrent[dayIndex] ?? 0) : 0,
      hiredPrevious: inPrevious ? (hiredPrevious[dayIndex] ?? 0) : 0,
    };
  });

  return { points };
}

function managerRow(
  managerId: string,
  fullName: string,
  teamLeaderCount: number,
  recruiterCount: number,
  arrivals: number,
  hired: number,
  paid: number,
  arrivalsPrevious: number,
  hiredPrevious: number,
  paidPrevious: number,
  bonuses: number,
  bonusUsd: number,
): ManagerOrgRow {
  return {
    managerId,
    fullName,
    isActive: true,
    teamLeaderCount,
    recruiterCount,
    arrivals,
    hired,
    paid,
    arrivalsPrevious,
    hiredPrevious,
    paidPrevious,
    drugTestFirstLoadBonuses: bonuses,
    bonusEarnedUsd: bonusUsd,
  };
}

function teamLeaderRow(
  teamLeaderId: string,
  fullName: string,
  managerId: string,
  managerName: string,
  recruiterCount: number,
  arrivals: number,
  hired: number,
  paid: number,
  arrivalsPrevious: number,
  hiredPrevious: number,
  paidPrevious: number,
  bonuses: number,
  bonusUsd: number,
): TeamLeaderOrgRow {
  return {
    teamLeaderId,
    fullName,
    isActive: true,
    managerId,
    managerName,
    recruiterCount,
    arrivals,
    hired,
    paid,
    arrivalsPrevious,
    hiredPrevious,
    paidPrevious,
    drugTestFirstLoadBonuses: bonuses,
    bonusEarnedUsd: bonusUsd,
  };
}

/** Presentation preview only. Replaced when live organization analytics load. */
export const EXAMPLE_ORG_REPORT: OrgAnalyticsReport = {
  managers: [
    managerRow("preview-mgr-brown", "Michael Brown", 4, 23, 71, 48, 35, 64, 42, 30, 8, 400),
    managerRow("preview-mgr-wilson", "Sarah Wilson", 3, 18, 62, 41, 29, 68, 44, 32, 6, 300),
  ],
  teamLeaders: [
    teamLeaderRow("preview-tl-williams", "Sarah Williams", "preview-mgr-brown", "Michael Brown", 7, 24, 16, 12, 22, 14, 11, 3, 150),
    teamLeaderRow("preview-tl-davis", "John Davis", "preview-mgr-brown", "Michael Brown", 6, 21, 14, 10, 19, 13, 9, 2, 100),
    teamLeaderRow("preview-tl-chen", "David Chen", "preview-mgr-brown", "Michael Brown", 6, 19, 13, 9, 17, 11, 8, 2, 100),
    teamLeaderRow("preview-tl-kovac", "Elena Kovac", "preview-mgr-brown", "Michael Brown", 4, 17, 12, 8, 15, 10, 7, 1, 50),
    teamLeaderRow("preview-tl-petrovic", "Ana Petrović", "preview-mgr-wilson", "Sarah Wilson", 7, 22, 15, 11, 25, 16, 12, 3, 150),
    teamLeaderRow("preview-tl-ilic", "Marko Ilić", "preview-mgr-wilson", "Sarah Wilson", 6, 20, 13, 9, 21, 14, 10, 2, 100),
    teamLeaderRow("preview-tl-jovanovic", "Luka Jovanović", "preview-mgr-wilson", "Sarah Wilson", 5, 18, 12, 8, 16, 11, 7, 1, 50),
  ],
  offices: [
    {
      officeId: "preview-office-nis",
      code: "nis",
      name: "Niš",
      recruiterCount: 18,
      teamLeaderCount: 3,
      managerCount: 1,
      arrivals: 58,
      arrivalsPrevious: 52,
      hired: 42,
      hiredPrevious: 38,
      paid: 31,
      paidPrevious: 29,
      drugTestFirstLoadBonuses: 6,
      bonusEarnedUsd: 300,
    },
    {
      officeId: "preview-office-belgrade",
      code: "belgrade",
      name: "Belgrade",
      recruiterCount: 23,
      teamLeaderCount: 4,
      managerCount: 1,
      arrivals: 63,
      arrivalsPrevious: 66,
      hired: 47,
      hiredPrevious: 49,
      paid: 36,
      paidPrevious: 37,
      drugTestFirstLoadBonuses: 8,
      bonusEarnedUsd: 400,
    },
  ],
};

export function buildExampleOfficeDailyTrends(periods: { start: string; end: string }): OfficeDailyTrendPoint[] {
  const days = inclusiveDayCount(periods.start, periods.end);
  const nisArrivals = spreadTotal(58, days, 0.12);
  const belgradeArrivals = spreadTotal(63, days, 0.28);
  const nisHired = spreadTotal(42, days, 0.2);
  const belgradeHired = spreadTotal(47, days, 0.35);
  const nisPaid = spreadTotal(31, days, 0.18);
  const belgradePaid = spreadTotal(36, days, 0.4);
  return Array.from({ length: days }, (_, dayIndex) => ({
    dayIndex,
    date: addCalendarDays(periods.start, dayIndex),
    nisArrivals: nisArrivals[dayIndex] ?? 0,
    belgradeArrivals: belgradeArrivals[dayIndex] ?? 0,
    nisHired: nisHired[dayIndex] ?? 0,
    belgradeHired: belgradeHired[dayIndex] ?? 0,
    nisPaid: nisPaid[dayIndex] ?? 0,
    belgradePaid: belgradePaid[dayIndex] ?? 0,
  }));
}
