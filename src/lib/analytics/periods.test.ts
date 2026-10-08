import { describe, expect, it } from "vitest";

import { compareMetric } from "@/lib/analytics/metrics";
import {
  calendarDateInTimeZone,
  inclusiveDayCount,
  precedingEqualLengthRange,
  resolveAnalyticsAsOf,
  resolveAnalyticsPeriods,
  startOfIsoWeek,
} from "@/lib/analytics/periods";
import { createAnalyticsService } from "@/lib/analytics/service";
import type { AnalyticsReportRaw } from "@/lib/analytics/types";

describe("analytics periods", () => {
  it("compares today to yesterday", () => {
    const period = resolveAnalyticsPeriods({ preset: "today", asOf: "2026-10-06" });
    expect(period).toMatchObject({
      start: "2026-10-06",
      end: "2026-10-06",
      previousStart: "2026-10-05",
      previousEnd: "2026-10-05",
      currentDayCount: 1,
      previousDayCount: 1,
    });
  });

  it("compares yesterday to the day before", () => {
    const period = resolveAnalyticsPeriods({ preset: "yesterday", asOf: "2026-10-06" });
    expect(period).toMatchObject({
      start: "2026-10-05",
      end: "2026-10-05",
      previousStart: "2026-10-04",
      previousEnd: "2026-10-04",
    });
  });

  it("uses Monday week boundaries for this week vs last week", () => {
    expect(startOfIsoWeek("2026-10-06")).toBe("2026-10-05");
    const period = resolveAnalyticsPeriods({ preset: "this_week", asOf: "2026-10-07" });
    expect(period).toMatchObject({
      start: "2026-10-05",
      end: "2026-10-07",
      previousStart: "2026-09-28",
      previousEnd: "2026-10-04",
    });
  });

  it("uses a complete Monday-Sunday last week", () => {
    const period = resolveAnalyticsPeriods({ preset: "last_week", asOf: "2026-10-07" });
    expect(period).toMatchObject({
      start: "2026-09-28",
      end: "2026-10-04",
      previousStart: "2026-09-21",
      previousEnd: "2026-09-27",
      currentDayCount: 7,
      previousDayCount: 7,
    });
  });

  it("compares this month to last calendar month", () => {
    const period = resolveAnalyticsPeriods({ preset: "this_month", asOf: "2026-10-06" });
    expect(period).toMatchObject({
      start: "2026-10-01",
      end: "2026-10-06",
      previousStart: "2026-09-01",
      previousEnd: "2026-09-30",
    });
  });

  it("compares last month to the preceding calendar month", () => {
    const period = resolveAnalyticsPeriods({ preset: "last_month", asOf: "2026-03-15" });
    expect(period).toMatchObject({
      start: "2026-02-01",
      end: "2026-02-28",
      previousStart: "2026-01-01",
      previousEnd: "2026-01-31",
    });
  });

  it("gives custom ranges an immediately preceding equal-length range", () => {
    const period = resolveAnalyticsPeriods({
      preset: "custom",
      asOf: "2026-10-20",
      start: "2026-10-10",
      end: "2026-10-20",
    });
    expect(inclusiveDayCount("2026-10-10", "2026-10-20")).toBe(11);
    expect(period).toMatchObject({
      start: "2026-10-10",
      end: "2026-10-20",
      previousStart: "2026-09-29",
      previousEnd: "2026-10-09",
      currentDayCount: 11,
      previousDayCount: 11,
    });
    expect(precedingEqualLengthRange("2026-10-10", "2026-10-20")).toEqual({
      start: "2026-09-29",
      end: "2026-10-09",
    });
  });

  it("does not silently use UTC when timezone and asOf are missing", () => {
    expect(() => resolveAnalyticsAsOf({})).toThrow(/timezone is not configured/i);
  });

  it("can derive asOf from a configured IANA timezone", () => {
    const now = new Date("2026-10-06T05:00:00.000Z");
    expect(calendarDateInTimeZone(now, "America/Los_Angeles")).toBe("2026-10-05");
    expect(resolveAnalyticsAsOf({ timezone: "America/Los_Angeles", now })).toBe("2026-10-05");
  });
});

describe("analytics metric comparison", () => {
  it("computes delta and percentage", () => {
    expect(compareMetric(12, 8)).toEqual({
      current: 12,
      previous: 8,
      delta: 4,
      percentageChange: 50,
    });
  });

  it("treats 0 → 0 as 0% and 0 → n as undefined percentage", () => {
    expect(compareMetric(0, 0).percentageChange).toBe(0);
    expect(compareMetric(5, 0).percentageChange).toBeNull();
  });
});

describe("analytics service", () => {
  it("attaches comparisons without ranking by bonus dollars", async () => {
    const raw: AnalyticsReportRaw = {
      kpis: {
        activeDrivers: { current: 2, previous: 1 },
        arrivals: { current: 3, previous: 1 },
        hired: { current: 2, previous: 2 },
        paid: { current: 1, previous: 0 },
      },
      recruiters: [
        {
          recruiterId: "r1",
          stageName: "Bonus Heavy",
          realName: "Bonus Heavy",
          isActive: false,
          arrivals: 0,
          hired: 0,
          paid: 0,
          drugTestFirstLoadBonuses: 9,
          bonusEarnedUsd: "450.00",
        },
        {
          recruiterId: "r2",
          stageName: "Hire Lead",
          realName: "Hire Lead",
          isActive: true,
          arrivals: 4,
          hired: 3,
          paid: 2,
          drugTestFirstLoadBonuses: 0,
          bonusEarnedUsd: 0,
        },
      ],
      bonus: {
        currentCount: 9,
        previousCount: 1,
        currentEarnedUsd: "450.00",
        previousEarnedUsd: 50,
        configuredAmountUsd: 50,
      },
    };

    const service = createAnalyticsService({
      async loadTimezone() {
        return null;
      },
      async loadReport() {
        return raw;
      },
      async loadDailyTrends() {
        return { points: [] };
      },
      async loadOrgReport() {
        return { managers: [], teamLeaders: [], offices: [] };
      },
      async loadOfficeDailyTrends() {
        return { points: [] };
      },
      async loadCompetition() {
        return {};
      },
    });

    const report = await service.getReport({ preset: "custom", asOf: "2026-10-20", start: "2026-10-10", end: "2026-10-20" });
    expect(report.kpis.paid).toMatchObject({ current: 1, previous: 0, delta: 1, percentageChange: null });
    expect(report.bonus.configuredAmountUsd).toBe(50);
    expect(report.bonus.totalBonusEarnedUsd).toBe(450);
    expect(report.timezone.status).toBe("tbd");
    expect(report.recruiters.map((row) => row.stageName)).toEqual(["Bonus Heavy", "Hire Lead"]);
    expect(report.recruiters[0]?.isActive).toBe(false);
  });
});
