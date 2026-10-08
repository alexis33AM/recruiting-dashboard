import { addCalendarDays, isIsoDate } from "@/lib/dates";

/**
 * Analytics uses inclusive calendar `date` values (YYYY-MM-DD), matching
 * `arrived_on` / `hired_on` / `paid_on` / `occurred_on` in PostgreSQL.
 *
 * Organization timezone is still TBD (`organization_settings.timezone`).
 * This module does not treat UTC as the business day. Callers must pass
 * `asOf` as the organization calendar date once timezone is configured.
 * `calendarDateInTimeZone` exists so that layer can be wired without
 * changing metric definitions.
 */
export const ANALYTICS_TIMEZONE_STATUS = "tbd" as const;

export type AnalyticsPeriodPreset =
  | "today"
  | "yesterday"
  | "this_week"
  | "last_week"
  | "this_month"
  | "last_month"
  | "custom";

export type AnalyticsPeriodBounds = {
  preset: AnalyticsPeriodPreset;
  start: string;
  end: string;
  previousStart: string;
  previousEnd: string;
  asOf: string;
  currentDayCount: number;
  previousDayCount: number;
};

function utcParts(iso: string): { year: number; month: number; day: number } {
  if (!isIsoDate(iso)) {
    throw new Error(`Invalid ISO date: ${iso}`);
  }
  return {
    year: Number(iso.slice(0, 4)),
    month: Number(iso.slice(5, 7)),
    day: Number(iso.slice(8, 10)),
  };
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

function isoFromUtc(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function utcDate(iso: string): Date {
  const { year, month, day } = utcParts(iso);
  return new Date(Date.UTC(year, month - 1, day));
}

/** Monday = 0 … Sunday = 6, using the calendar date (not local TZ). */
export function mondayOffset(iso: string): number {
  const dow = utcDate(iso).getUTCDay();
  return dow === 0 ? 6 : dow - 1;
}

export function startOfIsoWeek(iso: string): string {
  return addCalendarDays(iso, -mondayOffset(iso));
}

export function inclusiveDayCount(start: string, end: string): number {
  const ms = utcDate(end).getTime() - utcDate(start).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

export function startOfMonth(iso: string): string {
  const { year, month } = utcParts(iso);
  return isoFromUtc(year, month, 1);
}

export function endOfMonth(iso: string): string {
  const { year, month } = utcParts(iso);
  const last = new Date(Date.UTC(year, month, 0));
  return last.toISOString().slice(0, 10);
}

export function shiftMonth(iso: string, delta: number): string {
  const { year, month } = utcParts(iso);
  const shifted = new Date(Date.UTC(year, month - 1 + delta, 1));
  return shifted.toISOString().slice(0, 10);
}

export function precedingEqualLengthRange(start: string, end: string): { start: string; end: string } {
  const length = inclusiveDayCount(start, end);
  const previousEnd = addCalendarDays(start, -1);
  const previousStart = addCalendarDays(previousEnd, -(length - 1));
  return { start: previousStart, end: previousEnd };
}

export function calendarDateInTimeZone(now: Date, timeZone: string): string {
  const formatted = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  if (!isIsoDate(formatted)) {
    throw new Error(`Timezone ${timeZone} did not produce a calendar date.`);
  }
  return formatted;
}

/**
 * Business "today" for analytics. Explicit `asOf` always wins.
 * If `asOf` is omitted, a configured IANA timezone is required.
 * UTC is never used as a silent fallback.
 */
export function resolveAnalyticsAsOf(input: {
  asOf?: string | null;
  timezone?: string | null;
  now?: Date;
}): string {
  if (input.asOf) {
    if (!isIsoDate(input.asOf)) {
      throw new Error("asOf must be an ISO calendar date (YYYY-MM-DD).");
    }
    return input.asOf;
  }
  if (input.timezone) {
    return calendarDateInTimeZone(input.now ?? new Date(), input.timezone);
  }
  throw new Error(
    "Organization timezone is not configured. Pass asOf as the business calendar date; do not assume UTC.",
  );
}

export function resolveAnalyticsPeriods(input: {
  preset: AnalyticsPeriodPreset;
  asOf: string;
  start?: string | null;
  end?: string | null;
}): AnalyticsPeriodBounds {
  const asOf = input.asOf;
  if (!isIsoDate(asOf)) {
    throw new Error("asOf must be an ISO calendar date (YYYY-MM-DD).");
  }

  let start: string;
  let end: string;
  let previousStart: string;
  let previousEnd: string;
  const preset = input.preset;

  switch (preset) {
    case "today": {
      start = asOf;
      end = asOf;
      ({ start: previousStart, end: previousEnd } = precedingEqualLengthRange(start, end));
      break;
    }
    case "yesterday": {
      start = addCalendarDays(asOf, -1);
      end = start;
      ({ start: previousStart, end: previousEnd } = precedingEqualLengthRange(start, end));
      break;
    }
    case "this_week": {
      start = startOfIsoWeek(asOf);
      end = asOf;
      const lastWeekStart = addCalendarDays(start, -7);
      previousStart = lastWeekStart;
      previousEnd = addCalendarDays(start, -1);
      break;
    }
    case "last_week": {
      const thisWeekStart = startOfIsoWeek(asOf);
      start = addCalendarDays(thisWeekStart, -7);
      end = addCalendarDays(thisWeekStart, -1);
      previousStart = addCalendarDays(start, -7);
      previousEnd = addCalendarDays(start, -1);
      break;
    }
    case "this_month": {
      start = startOfMonth(asOf);
      end = asOf;
      const lastMonthAnchor = shiftMonth(start, -1);
      previousStart = lastMonthAnchor;
      previousEnd = endOfMonth(lastMonthAnchor);
      break;
    }
    case "last_month": {
      const lastMonthAnchor = shiftMonth(startOfMonth(asOf), -1);
      start = lastMonthAnchor;
      end = endOfMonth(lastMonthAnchor);
      const priorAnchor = shiftMonth(lastMonthAnchor, -1);
      previousStart = priorAnchor;
      previousEnd = endOfMonth(priorAnchor);
      break;
    }
    case "custom": {
      if (!input.start || !input.end || !isIsoDate(input.start) || !isIsoDate(input.end)) {
        throw new Error("Custom analytics periods require start and end ISO dates.");
      }
      if (input.start > input.end) {
        throw new Error("Custom analytics period start cannot be after end.");
      }
      start = input.start;
      end = input.end;
      ({ start: previousStart, end: previousEnd } = precedingEqualLengthRange(start, end));
      break;
    }
    default: {
      const exhaustive: never = preset;
      throw new Error(`Unknown analytics preset: ${exhaustive}`);
    }
  }

  return {
    preset,
    start,
    end,
    previousStart,
    previousEnd,
    asOf,
    currentDayCount: inclusiveDayCount(start, end),
    previousDayCount: inclusiveDayCount(previousStart, previousEnd),
  };
}
