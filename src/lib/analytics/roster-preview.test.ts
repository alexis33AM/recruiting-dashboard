import { describe, expect, it } from "vitest";

import { ROSTER_PREVIEW_RECRUITERS } from "@/lib/analytics/roster-preview";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

describe("roster preview stats", () => {
  it("covers every roster person with stage name primary and real name secondary", () => {
    expect(ROSTER_PREVIEW_RECRUITERS).toHaveLength(RECRUITER_ROSTER.length);
    expect(ROSTER_PREVIEW_RECRUITERS.map((row) => row.stageName)).toEqual(RECRUITER_ROSTER.map((row) => row.stageName));
    expect(ROSTER_PREVIEW_RECRUITERS.map((row) => row.realName)).toEqual(RECRUITER_ROSTER.map((row) => row.realName));
    expect(new Set(ROSTER_PREVIEW_RECRUITERS.map((row) => row.recruiterId)).size).toBe(RECRUITER_ROSTER.length);
  });

  it("gives a spread of arrivals rather than identical zeros", () => {
    const arrivals = ROSTER_PREVIEW_RECRUITERS.map((row) => row.arrivals);
    expect(Math.max(...arrivals)).toBeGreaterThan(10);
    expect(new Set(arrivals).size).toBeGreaterThan(8);
  });
});
