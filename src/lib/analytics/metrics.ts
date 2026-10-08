import type { MetricComparison } from "@/lib/analytics/types";

export function compareMetric(current: number, previous: number): MetricComparison {
  const delta = current - previous;
  let percentageChange: number | null;
  if (previous === 0) {
    percentageChange = current === 0 ? 0 : null;
  } else {
    percentageChange = (delta / previous) * 100;
  }
  return { current, previous, delta, percentageChange };
}

export function toNumber(value: number | string): number {
  return typeof value === "number" ? value : Number(value);
}
