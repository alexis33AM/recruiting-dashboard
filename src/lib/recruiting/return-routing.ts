import { addCalendarDays, compareIsoDates, isIsoDate } from "@/lib/dates";

export const SAME_RECORD_RETURN_MAX_DAYS = 10;

export type ReturnRouting = "same_record" | "new_record";

export function calendarDaysBetween(fromIso: string, toIso: string): number {
  if (!isIsoDate(fromIso) || !isIsoDate(toIso)) {
    throw new Error("Invalid ISO date");
  }
  const from = Date.parse(`${fromIso}T00:00:00.000Z`);
  const to = Date.parse(`${toIso}T00:00:00.000Z`);
  return Math.round((to - from) / 86_400_000);
}

export function classifyReturnGap(gapDays: number): ReturnRouting | "invalid" {
  if (gapDays < 0) {
    return "invalid";
  }
  if (gapDays <= SAME_RECORD_RETURN_MAX_DAYS) {
    return "same_record";
  }
  return "new_record";
}

export function classifyReturn(latestEndedOn: string, returnDate: string): {
  routing: ReturnRouting;
  gapDays: number;
} {
  const gapDays = calendarDaysBetween(latestEndedOn, returnDate);
  const routing = classifyReturnGap(gapDays);
  if (routing === "invalid") {
    throw new Error("invalid return date");
  }
  return { routing, gapDays };
}

export function eligibilityDate(hiredOn: string): string {
  return addCalendarDays(hiredOn, 30);
}

export function episodeCoversDate(
  startedOn: string,
  endedOn: string | null,
  date: string,
): boolean {
  if (compareIsoDates(startedOn, date) > 0) {
    return false;
  }
  if (endedOn === null) {
    return true;
  }
  return compareIsoDates(endedOn, date) > 0;
}
