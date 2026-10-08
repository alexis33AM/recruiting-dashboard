import { toNumber } from "@/lib/analytics/metrics";
import type { DailyTrendPoint, DailyTrends } from "@/lib/analytics/types";

export function normalizeDailyTrends(raw: unknown): DailyTrends {
  if (!raw || typeof raw !== "object") {
    return { points: [] };
  }
  const pointsValue = "points" in raw ? raw.points : undefined;
  if (!Array.isArray(pointsValue)) {
    return { points: [] };
  }

  const points: DailyTrendPoint[] = pointsValue
    .map((row) => {
      if (!row || typeof row !== "object") {
        return null;
      }
      const item = row as Record<string, unknown>;
      const dayIndex = toNumber(item.dayIndex as number | string);
      if (!Number.isFinite(dayIndex)) {
        return null;
      }
      const currentDate = typeof item.currentDate === "string" ? item.currentDate : null;
      const previousDate = typeof item.previousDate === "string" ? item.previousDate : null;
      return {
        dayIndex,
        currentDate,
        previousDate,
        arrivalsCurrent: currentDate ? Math.max(0, toNumber(item.arrivalsCurrent as number | string) || 0) : 0,
        arrivalsPrevious: previousDate ? Math.max(0, toNumber(item.arrivalsPrevious as number | string) || 0) : 0,
        hiredCurrent: currentDate ? Math.max(0, toNumber(item.hiredCurrent as number | string) || 0) : 0,
        hiredPrevious: previousDate ? Math.max(0, toNumber(item.hiredPrevious as number | string) || 0) : 0,
      };
    })
    .filter((row): row is DailyTrendPoint => row !== null)
    .sort((a, b) => a.dayIndex - b.dayIndex);

  return { points };
}

export function hasTrendActivity(points: DailyTrendPoint[]): boolean {
  return points.some(
    (point) =>
      (point.currentDate !== null && (point.arrivalsCurrent > 0 || point.hiredCurrent > 0)) ||
      (point.previousDate !== null && (point.arrivalsPrevious > 0 || point.hiredPrevious > 0)),
  );
}

export function metricHasActivity(
  points: DailyTrendPoint[],
  metric: "arrivals" | "hired",
): boolean {
  return points.some((point) => {
    if (metric === "arrivals") {
      return (
        (point.currentDate !== null && point.arrivalsCurrent > 0) ||
        (point.previousDate !== null && point.arrivalsPrevious > 0)
      );
    }
    return (
      (point.currentDate !== null && point.hiredCurrent > 0) || (point.previousDate !== null && point.hiredPrevious > 0)
    );
  });
}

export type ChartInset = {
  left: number;
  right: number;
  top: number;
  bottom: number;
};

export type SeriesPoint = {
  index: number;
  x: number;
  y: number;
  value: number;
  date: string;
};

export function seriesCoordinates(
  points: DailyTrendPoint[],
  metric: "arrivals" | "hired",
  period: "current" | "previous",
  width: number,
  height: number,
  inset: ChartInset,
  maxValue: number,
): SeriesPoint[] {
  const innerWidth = Math.max(1, width - inset.left - inset.right);
  const innerHeight = Math.max(1, height - inset.top - inset.bottom);
  const lastIndex = Math.max(points.length - 1, 0);
  const safeMax = Math.max(maxValue, 1);

  return points.flatMap((point) => {
    const date = period === "current" ? point.currentDate : point.previousDate;
    if (!date) {
      return [];
    }
    const value =
      metric === "arrivals"
        ? period === "current"
          ? point.arrivalsCurrent
          : point.arrivalsPrevious
        : period === "current"
          ? point.hiredCurrent
          : point.hiredPrevious;
    const x =
      lastIndex === 0
        ? inset.left + innerWidth / 2
        : inset.left + (point.dayIndex / lastIndex) * innerWidth;
    const y = inset.top + (1 - value / safeMax) * innerHeight;
    return [{ index: point.dayIndex, x, y, value, date }];
  });
}

export function trendMax(points: DailyTrendPoint[], metric: "arrivals" | "hired"): number {
  return points.reduce((max, point) => {
    const values =
      metric === "arrivals"
        ? [point.currentDate ? point.arrivalsCurrent : 0, point.previousDate ? point.arrivalsPrevious : 0]
        : [point.currentDate ? point.hiredCurrent : 0, point.previousDate ? point.hiredPrevious : 0];
    return Math.max(max, ...values);
  }, 0);
}

export function polylinePath(series: Pick<SeriesPoint, "x" | "y">[]): string {
  if (series.length === 0) {
    return "";
  }
  return series.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)} ${point.y.toFixed(2)}`).join(" ");
}

export function yTickValues(maxValue: number): number[] {
  if (maxValue <= 0) {
    return [0];
  }
  if (maxValue === 1) {
    return [0, 1];
  }
  const mid = Math.round(maxValue / 2);
  if (mid === 0 || mid === maxValue) {
    return [0, maxValue];
  }
  return [0, mid, maxValue];
}
