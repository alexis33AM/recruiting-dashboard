export type MetricComparison = {
  current: number;
  previous: number;
  delta: number;
  percentageChange: number | null;
};

export type AnalyticsKpiSummary = {
  activeDrivers: MetricComparison;
  arrivals: MetricComparison;
  hired: MetricComparison;
  paid: MetricComparison;
};

export type RecruiterPerformanceRow = {
  recruiterId: string;
  stageName: string;
  realName: string;
  isActive: boolean;
  arrivals: number;
  hired: number;
  paid: number;
  drugTestFirstLoadBonuses: number;
  bonusEarnedUsd: number;
};

export type BonusAnalyticsSummary = {
  totalQualifyingBonuses: number;
  totalBonusEarnedUsd: number;
  previousQualifyingBonuses: number;
  previousBonusEarnedUsd: number;
  configuredAmountUsd: number;
};

export type AnalyticsTimezoneMeta = {
  status: "tbd" | "configured";
  timezone: string | null;
  asOf: string;
  note: string;
};

export type DailyTrendPoint = {
  dayIndex: number;
  currentDate: string | null;
  previousDate: string | null;
  arrivalsCurrent: number;
  arrivalsPrevious: number;
  hiredCurrent: number;
  hiredPrevious: number;
};

export type DailyTrends = {
  points: DailyTrendPoint[];
};

export type ManagerOrgRow = {
  managerId: string;
  fullName: string;
  realName?: string | null;
  isActive: boolean;
  teamLeaderCount: number;
  recruiterCount: number;
  arrivals: number;
  hired: number;
  paid: number;
  arrivalsPrevious: number;
  hiredPrevious: number;
  paidPrevious: number;
  drugTestFirstLoadBonuses: number;
  bonusEarnedUsd: number;
};

export type TeamLeaderOrgRow = {
  teamLeaderId: string;
  fullName: string;
  realName?: string | null;
  isActive: boolean;
  managerId: string | null;
  managerName: string | null;
  recruiterCount: number;
  arrivals: number;
  hired: number;
  paid: number;
  arrivalsPrevious: number;
  hiredPrevious: number;
  paidPrevious: number;
  drugTestFirstLoadBonuses: number;
  bonusEarnedUsd: number;
};

export type OfficeOrgRow = {
  officeId: string;
  code: "nis" | "belgrade";
  name: string;
  recruiterCount: number;
  teamLeaderCount: number;
  managerCount: number;
  arrivals: number;
  arrivalsPrevious: number;
  hired: number;
  hiredPrevious: number;
  paid: number;
  paidPrevious: number;
  drugTestFirstLoadBonuses: number;
  bonusEarnedUsd: number;
};

export type OrgAnalyticsReport = {
  managers: ManagerOrgRow[];
  teamLeaders: TeamLeaderOrgRow[];
  offices: OfficeOrgRow[];
};

export type OfficeDailyTrendPoint = {
  dayIndex: number;
  date: string;
  nisArrivals: number;
  belgradeArrivals: number;
  nisHired: number;
  belgradeHired: number;
  nisPaid: number;
  belgradePaid: number;
};

export type OfficeDailyTrends = {
  points: OfficeDailyTrendPoint[];
};

export type AnalyticsReport = {
  periods: {
    preset: string;
    start: string;
    end: string;
    previousStart: string;
    previousEnd: string;
    asOf: string;
    currentDayCount: number;
    previousDayCount: number;
  };
  timezone: AnalyticsTimezoneMeta;
  kpis: AnalyticsKpiSummary;
  recruiters: RecruiterPerformanceRow[];
  bonus: BonusAnalyticsSummary;
};

export type AnalyticsReportRaw = {
  kpis: {
    activeDrivers: { current: number; previous: number };
    arrivals: { current: number; previous: number };
    hired: { current: number; previous: number };
    paid: { current: number; previous: number };
  };
  recruiters: Array<{
    recruiterId: string;
    stageName: string;
    realName: string;
    isActive: boolean;
    arrivals: number;
    hired: number;
    paid: number;
    drugTestFirstLoadBonuses: number;
    bonusEarnedUsd: number | string;
  }>;
  bonus: {
    currentCount: number;
    previousCount: number;
    currentEarnedUsd: number | string;
    previousEarnedUsd: number | string;
    configuredAmountUsd: number | string;
  };
};
