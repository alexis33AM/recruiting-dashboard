import { describe, expect, it } from "vitest";

import { recruiterPreviewId } from "@/lib/analytics/roster-preview";
import {
  ARRIVAL_LOG_END,
  ARRIVAL_LOG_START,
  arrivalLogRows,
  performanceForRange,
  rangeContainsArrivalLog,
  stageNameForSheetFirst,
  trendsForRange,
} from "@/lib/recruiting/arrival-log";

describe("October arrival log", () => {
  it("matches every sheet first name to a roster stage name", () => {
    const stages = new Set(arrivalLogRows().map((row) => stageNameForSheetFirst(row.first)));
    expect(stages.has("Gigi Baker")).toBe(true);
    expect(stages.has("Ena Crowe")).toBe(true);
    expect(stages.has("Ema Ross")).toBe(true);
    expect(arrivalLogRows()).toHaveLength(197);
  });

  it("counts a row as an arrival and a green row as a hire, with paid still at zero", () => {
    const rows = performanceForRange("2026-10-01", "2026-10-14");
    const gigi = rows.find((row) => row.stageName === "Gigi Baker");
    const levi = rows.find((row) => row.stageName === "Levi Taylor");
    expect(gigi).toMatchObject({ arrivals: 2, hired: 1, paid: 0 });
    expect(levi).toMatchObject({ arrivals: 3, hired: 2, paid: 0 });
    expect(rows.reduce((sum, row) => sum + row.arrivals, 0)).toBe(arrivalLogRows().length);
    expect(rows.every((row) => row.hired <= row.arrivals)).toBe(true);
  });

  it("shows the block only on a range that covers Oct 5 through Oct 14", () => {
    expect(rangeContainsArrivalLog(ARRIVAL_LOG_START, ARRIVAL_LOG_END)).toBe(true);
    expect(rangeContainsArrivalLog("2026-10-14", "2026-10-14")).toBe(false);
    expect(performanceForRange("2026-10-14", "2026-10-14").every((row) => row.arrivals === 0)).toBe(true);
  });

  it("keeps the trend total equal to the sheet", () => {
    const trends = trendsForRange({
      start: "2026-10-01",
      end: "2026-10-14",
      previousStart: "2026-09-01",
      previousEnd: "2026-09-30",
    });
    const arrivals = trends.points.reduce((sum, point) => sum + point.arrivalsCurrent, 0);
    const hired = trends.points.reduce((sum, point) => sum + point.hiredCurrent, 0);
    const loggedHired = arrivalLogRows().filter((row) => row.hired).length;
    expect(arrivals).toBe(arrivalLogRows().length);
    expect(hired).toBe(loggedHired);
    expect(trends.points.reduce((sum, point) => sum + point.arrivalsPrevious, 0)).toBe(0);
  });

  it("adds a Slack arrival to that recruiter without changing hired or the sheet", () => {
    const gigiId = recruiterPreviewId("Gigi Baker");
    const sheet = performanceForRange("2026-10-01", "2026-10-31");
    const withSlack = performanceForRange("2026-10-01", "2026-10-31", [
      { recruiterId: gigiId, arrivedOn: "2026-10-28" },
    ]);
    const before = sheet.find((row) => row.recruiterId === gigiId);
    const after = withSlack.find((row) => row.recruiterId === gigiId);
    expect(after?.arrivals).toBe((before?.arrivals ?? 0) + 1);
    expect(after?.hired).toBe(before?.hired);
    expect(after?.paid).toBe(0);
    expect(performanceForRange("2026-10-28", "2026-10-28", [{ recruiterId: gigiId, arrivedOn: "2026-10-28" }]).find((row) => row.recruiterId === gigiId)?.arrivals).toBe(1);
  });
});
