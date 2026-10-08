import { isIsoDate } from "@/lib/dates";
import { ANALYTICS_TIMEZONE_STATUS, calendarDateInTimeZone } from "@/lib/analytics/periods";
import type { AnalyticsPeriodPreset } from "@/lib/analytics/periods";
import { analyticsQuerySchema, analyticsPeriodPresetSchema, type AnalyticsQueryInput } from "@/lib/analytics/schemas";
import { getOrganizationTimezone } from "@/lib/config/organization";

export const PERIOD_PRESET_LABELS: Record<AnalyticsPeriodPreset, string> = {
  today: "Today",
  yesterday: "Yesterday",
  this_week: "This week",
  last_week: "Last week",
  this_month: "This month",
  last_month: "Last month",
  custom: "Custom",
};

export function formatIsoDate(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  const day = Number(iso.slice(8, 10));
  const date = new Date(Date.UTC(year, month - 1, day));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function formatPeriodRange(start: string, end: string): string {
  if (start === end) {
    return formatIsoDate(start);
  }
  return `${formatIsoDate(start)} – ${formatIsoDate(end)}`;
}

export function formatSignedInteger(value: number): string {
  if (value > 0) {
    return `+${value}`;
  }
  return String(value);
}

export function formatPercentageChange(value: number | null): string {
  if (value === null) {
    return "—";
  }
  const rounded = Math.round(value * 10) / 10;
  const body = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
  if (rounded > 0) {
    return `+${body}%`;
  }
  if (rounded < 0) {
    return `${body}%`;
  }
  return "0%";
}

export function formatRank(rank: number): string {
  return String(rank).padStart(2, "0");
}

export function formatBonusUsd(value: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

const GAP_LABEL = {
  arrivals: "ARR",
  hired: "HIRED",
  paid: "PAID",
} as const;

export function formatGapToPass(gap: { metric: "arrivals" | "hired" | "paid"; amount: number } | null): string {
  if (!gap) {
    return "—";
  }
  return `+${gap.amount} ${GAP_LABEL[gap.metric]}`;
}

/**
 * Dashboard as-of date. Explicit query param wins.
 * If organization timezone is configured, the clock is converted to that calendar day.
 * Otherwise the UTC calendar date is used and the UI must label timezone as TBD.
 */
export function resolveDashboardAsOf(asOfParam: string | undefined, now = new Date()): {
  asOf: string;
  timezone: string | null;
  timezoneStatus: "tbd" | "configured";
} {
  const timezone = getOrganizationTimezone();
  if (asOfParam && isIsoDate(asOfParam)) {
    return {
      asOf: asOfParam,
      timezone,
      timezoneStatus: timezone ? "configured" : ANALYTICS_TIMEZONE_STATUS,
    };
  }
  if (timezone) {
    return { asOf: calendarDateInTimeZone(now, timezone), timezone, timezoneStatus: "configured" };
  }
  return {
    asOf: now.toISOString().slice(0, 10),
    timezone: null,
    timezoneStatus: ANALYTICS_TIMEZONE_STATUS,
  };
}

export function parseDashboardQuery(search: {
  preset?: string;
  asOf?: string;
  start?: string;
  end?: string;
}): AnalyticsQueryInput {
  const resolved = resolveDashboardAsOf(search.asOf);
  const presetResult = analyticsPeriodPresetSchema.safeParse(search.preset ?? "this_month");
  const preset = presetResult.success ? presetResult.data : "this_month";
  const parsed = analyticsQuerySchema.safeParse({
    preset,
    asOf: resolved.asOf,
    start: search.start,
    end: search.end,
  });
  if (!parsed.success) {
    return { preset: "this_month", asOf: resolved.asOf };
  }
  return parsed.data;
}
