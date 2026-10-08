import { compareMetric, toNumber } from "@/lib/analytics/metrics";
import type { AnalyticsDataAccess } from "@/lib/analytics/data-access";
import { normalizeCompetition, type CompetitionSnapshot } from "@/lib/analytics/competition";
import {
  ANALYTICS_TIMEZONE_STATUS,
  resolveAnalyticsAsOf,
  resolveAnalyticsPeriods,
} from "@/lib/analytics/periods";
import { normalizeOfficeDailyTrends, normalizeOrgReport } from "@/lib/analytics/org";
import { analyticsQuerySchema, type AnalyticsQueryInput } from "@/lib/analytics/schemas";
import { normalizeDailyTrends } from "@/lib/analytics/trends";
import type {
  AnalyticsKpiSummary,
  AnalyticsReport,
  DailyTrends,
  OfficeDailyTrends,
  OrgAnalyticsReport,
  RecruiterPerformanceRow,
} from "@/lib/analytics/types";
import { BusinessError } from "@/lib/recruiting/errors";

function parseOrThrow(input: unknown): AnalyticsQueryInput {
  const result = analyticsQuerySchema.safeParse(input);
  if (!result.success) {
    throw new BusinessError("validation", result.error.issues[0]?.message ?? "Invalid analytics query.");
  }
  return result.data;
}

export function createAnalyticsService(db: AnalyticsDataAccess) {
  return {
    async getReport(input: AnalyticsQueryInput): Promise<AnalyticsReport> {
      const parsed = parseOrThrow(input);
      const timezone = await db.loadTimezone();
      let asOf: string;
      try {
        asOf = resolveAnalyticsAsOf({ asOf: parsed.asOf, timezone });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Analytics as-of date is required.",
        );
      }

      let periods;
      try {
        periods = resolveAnalyticsPeriods({
          preset: parsed.preset,
          asOf,
          start: parsed.start,
          end: parsed.end,
        });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Invalid analytics period.",
        );
      }

      const raw = await db.loadReport({
        start: periods.start,
        end: periods.end,
        previousStart: periods.previousStart,
        previousEnd: periods.previousEnd,
        earnedAsOf: asOf,
      });

      const kpis: AnalyticsKpiSummary = {
        activeDrivers: compareMetric(raw.kpis.activeDrivers.current, raw.kpis.activeDrivers.previous),
        arrivals: compareMetric(raw.kpis.arrivals.current, raw.kpis.arrivals.previous),
        hired: compareMetric(raw.kpis.hired.current, raw.kpis.hired.previous),
        paid: compareMetric(raw.kpis.paid.current, raw.kpis.paid.previous),
      };

      const recruiters: RecruiterPerformanceRow[] = (raw.recruiters ?? []).map((row) => ({
        recruiterId: row.recruiterId,
        stageName: row.stageName,
        realName: row.realName,
        isActive: row.isActive,
        arrivals: row.arrivals,
        hired: row.hired,
        paid: row.paid,
        drugTestFirstLoadBonuses: row.drugTestFirstLoadBonuses,
        bonusEarnedUsd: toNumber(row.bonusEarnedUsd),
      }));

      return {
        periods,
        timezone: {
          status: timezone ? "configured" : ANALYTICS_TIMEZONE_STATUS,
          timezone,
          asOf,
          note: timezone
            ? "Calendar dates are interpreted in the configured organization timezone when asOf is derived from now."
            : "Organization timezone is TBD. Analytics uses explicit calendar asOf dates and does not assume UTC business days.",
        },
        kpis,
        recruiters,
        bonus: {
          totalQualifyingBonuses: raw.bonus.currentCount,
          totalBonusEarnedUsd: toNumber(raw.bonus.currentEarnedUsd),
          previousQualifyingBonuses: raw.bonus.previousCount,
          previousBonusEarnedUsd: toNumber(raw.bonus.previousEarnedUsd),
          configuredAmountUsd: toNumber(raw.bonus.configuredAmountUsd),
        },
      };
    },

    async getDailyTrends(input: AnalyticsQueryInput): Promise<DailyTrends> {
      const parsed = parseOrThrow(input);
      const timezone = await db.loadTimezone();
      let asOf: string;
      try {
        asOf = resolveAnalyticsAsOf({ asOf: parsed.asOf, timezone });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Analytics as-of date is required.",
        );
      }

      let periods;
      try {
        periods = resolveAnalyticsPeriods({
          preset: parsed.preset,
          asOf,
          start: parsed.start,
          end: parsed.end,
        });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Invalid analytics period.",
        );
      }

      const raw = await db.loadDailyTrends({
        start: periods.start,
        end: periods.end,
        previousStart: periods.previousStart,
        previousEnd: periods.previousEnd,
      });
      return normalizeDailyTrends(raw);
    },

    async getOrgReport(input: AnalyticsQueryInput): Promise<OrgAnalyticsReport> {
      const parsed = parseOrThrow(input);
      const timezone = await db.loadTimezone();
      let asOf: string;
      try {
        asOf = resolveAnalyticsAsOf({ asOf: parsed.asOf, timezone });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Analytics as-of date is required.",
        );
      }

      let periods;
      try {
        periods = resolveAnalyticsPeriods({
          preset: parsed.preset,
          asOf,
          start: parsed.start,
          end: parsed.end,
        });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Invalid analytics period.",
        );
      }

      const raw = await db.loadOrgReport({
        start: periods.start,
        end: periods.end,
        previousStart: periods.previousStart,
        previousEnd: periods.previousEnd,
        earnedAsOf: asOf,
      });
      return normalizeOrgReport(raw);
    },

    async getOfficeDailyTrends(input: AnalyticsQueryInput): Promise<OfficeDailyTrends> {
      const parsed = parseOrThrow(input);
      const timezone = await db.loadTimezone();
      let asOf: string;
      try {
        asOf = resolveAnalyticsAsOf({ asOf: parsed.asOf, timezone });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Analytics as-of date is required.",
        );
      }

      let periods;
      try {
        periods = resolveAnalyticsPeriods({
          preset: parsed.preset,
          asOf,
          start: parsed.start,
          end: parsed.end,
        });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Invalid analytics period.",
        );
      }

      const raw = await db.loadOfficeDailyTrends({
        start: periods.start,
        end: periods.end,
        earnedAsOf: asOf,
      });
      return normalizeOfficeDailyTrends(raw);
    },

    async getCompetition(input: AnalyticsQueryInput): Promise<CompetitionSnapshot> {
      const parsed = parseOrThrow(input);
      const timezone = await db.loadTimezone();
      let asOf: string;
      try {
        asOf = resolveAnalyticsAsOf({ asOf: parsed.asOf, timezone });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Analytics as-of date is required.",
        );
      }

      let periods;
      try {
        periods = resolveAnalyticsPeriods({
          preset: parsed.preset,
          asOf,
          start: parsed.start,
          end: parsed.end,
        });
      } catch (error) {
        throw new BusinessError(
          "validation",
          error instanceof Error ? error.message : "Invalid analytics period.",
        );
      }

      const raw = await db.loadCompetition({
        asOf,
        start: periods.start,
        end: periods.end,
        earnedAsOf: asOf,
        windowDays: periods.currentDayCount,
      });
      return normalizeCompetition(raw);
    },
  };
}

export type AnalyticsService = ReturnType<typeof createAnalyticsService>;
