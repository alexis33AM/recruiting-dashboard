import { describe, expect, it } from "vitest";

import { EXAMPLE_KPIS, buildExampleDailyTrends } from "@/lib/analytics/example-preview";
import { createAnalyticsService } from "@/lib/analytics/service";
import {
  hasTrendActivity,
  normalizeDailyTrends,
  polylinePath,
  seriesCoordinates,
  trendMax,
} from "@/lib/analytics/trends";

const inset = { left: 0, right: 0, top: 0, bottom: 0 };

describe("daily trends", () => {
  it("aligns current and previous days by period offset and ignores invented series", () => {
    const trends = normalizeDailyTrends({
      points: [
        {
          dayIndex: 1,
          currentDate: "2026-10-02",
          previousDate: "2026-09-02",
          arrivalsCurrent: "2",
          arrivalsPrevious: 1,
          hiredCurrent: 0,
          hiredPrevious: 0,
        },
        {
          dayIndex: 0,
          currentDate: "2026-10-01",
          previousDate: "2026-09-01",
          arrivalsCurrent: 1,
          arrivalsPrevious: 0,
          hiredCurrent: 0,
          hiredPrevious: 0,
        },
        {
          dayIndex: 2,
          currentDate: null,
          previousDate: "2026-09-03",
          arrivalsCurrent: 99,
          arrivalsPrevious: 4,
          hiredCurrent: 99,
          hiredPrevious: 0,
        },
      ],
    });

    expect(trends.points.map((point) => point.dayIndex)).toEqual([0, 1, 2]);
    expect(trends.points[2]?.arrivalsCurrent).toBe(0);
    expect(trends.points[2]?.arrivalsPrevious).toBe(4);
    expect(hasTrendActivity(trends.points)).toBe(true);
    expect(trendMax(trends.points, "arrivals")).toBe(4);
  });

  it("builds a current-period polyline from real coordinates", () => {
    const points = normalizeDailyTrends({
      points: [
        {
          dayIndex: 0,
          currentDate: "2026-10-01",
          previousDate: "2026-09-01",
          arrivalsCurrent: 0,
          arrivalsPrevious: 2,
          hiredCurrent: 0,
          hiredPrevious: 0,
        },
        {
          dayIndex: 1,
          currentDate: "2026-10-02",
          previousDate: "2026-09-02",
          arrivalsCurrent: 4,
          arrivalsPrevious: 2,
          hiredCurrent: 0,
          hiredPrevious: 0,
        },
      ],
    }).points;
    const series = seriesCoordinates(points, "arrivals", "current", 100, 100, inset, 4);
    expect(series[0]?.y).toBe(100);
    expect(series[1]?.y).toBe(0);
    expect(polylinePath(series)).toBe("M0.00 100.00 L100.00 0.00");
  });

  it("loads trends through the analytics service using resolved periods", async () => {
    const service = createAnalyticsService({
      async loadTimezone() {
        return null;
      },
      async loadReport() {
        throw new Error("report should not be used for trends");
      },
      async loadDailyTrends(input) {
        expect(input).toEqual({
          start: "2026-10-01",
          end: "2026-10-06",
          previousStart: "2026-09-01",
          previousEnd: "2026-09-30",
        });
        return {
          points: [
            {
              dayIndex: 0,
              currentDate: "2026-10-01",
              previousDate: "2026-09-01",
              arrivalsCurrent: 1,
              arrivalsPrevious: 0,
              hiredCurrent: 0,
              hiredPrevious: 0,
            },
          ],
        };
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

    const trends = await service.getDailyTrends({ preset: "this_month", asOf: "2026-10-06" });
    expect(trends.points).toHaveLength(1);
    expect(trends.points[0]?.arrivalsCurrent).toBe(1);
  });

  it("treats empty series as no trend data", () => {
    expect(hasTrendActivity([])).toBe(false);
    expect(
      hasTrendActivity([
        {
          dayIndex: 0,
          currentDate: "2026-10-01",
          previousDate: "2026-09-01",
          arrivalsCurrent: 0,
          arrivalsPrevious: 0,
          hiredCurrent: 0,
          hiredPrevious: 0,
        },
      ]),
    ).toBe(false);
  });
});

describe("example daily trends preview", () => {
  it("spreads example KPI totals across the selected period lengths", () => {
    const trends = buildExampleDailyTrends({
      start: "2026-10-01",
      end: "2026-10-06",
      previousStart: "2026-09-01",
      previousEnd: "2026-09-30",
    });
    expect(trends.points).toHaveLength(30);
    expect(trends.points.filter((point) => point.currentDate).length).toBe(6);
    expect(trends.points.reduce((sum, point) => sum + point.arrivalsCurrent, 0)).toBe(EXAMPLE_KPIS.arrivals.current);
    expect(trends.points.reduce((sum, point) => sum + point.arrivalsPrevious, 0)).toBe(EXAMPLE_KPIS.arrivals.previous);
    expect(trends.points.reduce((sum, point) => sum + point.hiredCurrent, 0)).toBe(EXAMPLE_KPIS.hired.current);
    expect(trends.points.reduce((sum, point) => sum + point.hiredPrevious, 0)).toBe(EXAMPLE_KPIS.hired.previous);
  });
});
