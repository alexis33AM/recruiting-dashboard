import { isIsoDate } from "@/lib/dates";

export function isRealIsoDate(value: string): boolean {
  if (!isIsoDate(value)) return false;
  const [yearRaw, monthRaw, dayRaw] = value.split("-");
  const year = Number(yearRaw);
  const month = Number(monthRaw);
  const day = Number(dayRaw);
  if (!year || !month || !day) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Calendar date of the Slack message. Uses UTC when the org timezone is unset. Not the processing time. */
export function calendarDateFromSlackTs(ts: string, timeZone: string | null): string | null {
  const seconds = Number(ts.split(".")[0]);
  if (!Number.isFinite(seconds)) return null;
  const zone = timeZone && timeZone.length > 0 ? timeZone : "UTC";
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date(seconds * 1000));
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;
    const day = parts.find((part) => part.type === "day")?.value;
    if (!year || !month || !day) return null;
    const iso = `${year}-${month}-${day}`;
    return isRealIsoDate(iso) ? iso : null;
  } catch {
    return null;
  }
}
