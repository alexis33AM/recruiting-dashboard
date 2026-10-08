import type { AnalyticsQueryInput } from "@/lib/analytics/schemas";
import type {
  AnalyticsReportRaw,
  DailyTrends,
  OfficeDailyTrends,
  OrgAnalyticsReport,
} from "@/lib/analytics/types";

export type AnalyticsDataAccess = {
  loadTimezone(): Promise<string | null>;
  loadReport(input: {
    start: string;
    end: string;
    previousStart: string;
    previousEnd: string;
    earnedAsOf: string;
  }): Promise<AnalyticsReportRaw>;
  loadDailyTrends(input: {
    start: string;
    end: string;
    previousStart: string;
    previousEnd: string;
  }): Promise<DailyTrends>;
  loadOrgReport(input: {
    start: string;
    end: string;
    previousStart: string;
    previousEnd: string;
    earnedAsOf: string;
  }): Promise<OrgAnalyticsReport>;
  loadOfficeDailyTrends(input: {
    start: string;
    end: string;
    earnedAsOf: string;
  }): Promise<OfficeDailyTrends>;
  loadCompetition(input: {
    asOf: string;
    start: string;
    end: string;
    earnedAsOf: string;
    windowDays: number;
  }): Promise<unknown>;
};

export type AnalyticsQuery = AnalyticsQueryInput;
