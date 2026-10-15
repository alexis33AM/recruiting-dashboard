import { describe, expect, it } from "vitest";

import { recruiterPreviewId, ROSTER_PREVIEW_PREVIOUS, ROSTER_PREVIEW_RECRUITERS } from "@/lib/analytics/roster-preview";
import {
  buildLocalOrgReport,
  ORG_TEAM_LEADERS,
  RECRUITER_ORG_ASSIGNMENTS,
} from "@/lib/recruiting/organization";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

describe("organization assignments", () => {
  it("assigns every roster recruiter exactly once", () => {
    expect(RECRUITER_ORG_ASSIGNMENTS).toHaveLength(RECRUITER_ROSTER.length);
    expect(new Set(RECRUITER_ORG_ASSIGNMENTS.map((row) => row.recruiterId)).size).toBe(RECRUITER_ROSTER.length);
  });

  it("keeps the existing roster in Belgrade and the added roster in Niš", () => {
    const belgrade = RECRUITER_ORG_ASSIGNMENTS.filter((row) => row.officeCode === "belgrade");
    const nis = RECRUITER_ORG_ASSIGNMENTS.filter((row) => row.officeCode === "nis");
    expect(belgrade).toHaveLength(41);
    expect(nis).toHaveLength(56);
    expect(belgrade.every((row) => row.managerName === "Ross Hall")).toBe(true);
    expect(nis.filter((row) => row.managerName === "Aleksa")).toHaveLength(30);
    expect(nis.filter((row) => row.managerName === "Stacy Adams")).toHaveLength(26);
  });

  it("assigns each recruiter to the team leader from the roster table", () => {
    const leaderOf = (stageName: string) =>
      RECRUITER_ORG_ASSIGNMENTS.find((row) => row.recruiterId === recruiterPreviewId(stageName))?.teamLeaderName;
    expect(leaderOf("Enzo Garcia")).toBe("Ema Ross");
    expect(leaderOf("Ema Ross")).toBe("Ema Ross");
    expect(leaderOf("Austin Smith")).toBe("Hugo Jensen");
    expect(leaderOf("Steve Stone")).toBe("Damon Black");
    expect(leaderOf("Tristan Thompson")).toBe("Damon Black");
    expect(leaderOf("Ena Crowe")).toBe("Millie Scavelli");
    expect(leaderOf("Jackie Accardo")).toBe("Millie Scavelli");
    expect(leaderOf("Cody Cooper")).toBe("Greg Stone");
    expect(leaderOf("Adam White")).toBe("Greg Stone");
    expect(leaderOf("Evelin Adams")).toBe("Hunter Davis");
    expect(leaderOf("John Brown")).toBe("Riley Freeman");
    expect(leaderOf("Betty Smith")).toBe("Riley Freeman");
    expect(leaderOf("Kyle Butler")).toBe("Paul Allen");
    expect(leaderOf("Nathan Hill")).toBe("Paul Allen");
    expect(leaderOf("Paul Allen")).toBe("Paul Allen");
    expect(leaderOf("Luca Davis")).toBe("Zack Barron");
    expect(leaderOf("Jerry Miller")).toBe("Peter Cook");
    expect(leaderOf("Larry Davis")).toBe("Zack Barron");
    expect(leaderOf("Gary Reed")).toBe("Diego Alvarez");
    expect(leaderOf("Ryan Butler")).toBe("Peter Cook");
    expect(ORG_TEAM_LEADERS.map((leader) => leader.members.length)).toEqual([10, 10, 12, 9, 7, 4, 9, 10, 7, 6, 13]);
  });

  it("rolls recruiter stats into office and manager standings", () => {
    const report = buildLocalOrgReport(ROSTER_PREVIEW_RECRUITERS, ROSTER_PREVIEW_PREVIOUS);
    expect(report.managers.map((manager) => manager.fullName)).toEqual(["Ross Hall", "Aleksa", "Stacy Adams"]);
    expect(report.managers[0]?.teamLeaderCount).toBe(4);
    expect(report.managers[0]?.recruiterCount).toBe(41);
    expect(report.managers[1]?.realName).toBe("Aleksa Milenkovic");
    expect(report.managers[1]?.teamLeaderCount).toBe(4);
    expect(report.managers[1]?.recruiterCount).toBe(30);
    expect(report.managers[2]?.realName).toBe("Snezana Arsic");
    expect(report.managers[2]?.teamLeaderCount).toBe(3);
    expect(report.managers[2]?.recruiterCount).toBe(26);
    expect(report.offices.find((office) => office.code === "nis")?.managerCount).toBe(2);
    expect(report.teamLeaders.map((leader) => leader.fullName)).toEqual([
      "Ema Ross",
      "Hugo Jensen",
      "Damon Black",
      "Millie Scavelli",
      "Greg Stone",
      "Hunter Davis",
      "Paul Allen",
      "Riley Freeman",
      "Diego Alvarez",
      "Peter Cook",
      "Zack Barron",
    ]);
    expect(report.offices.map((office) => office.code).sort()).toEqual(["belgrade", "nis"]);
    const totalArrivals = ROSTER_PREVIEW_RECRUITERS.reduce((sum, row) => sum + row.arrivals, 0);
    expect(report.offices.reduce((sum, office) => sum + office.arrivals, 0)).toBe(totalArrivals);
    expect(report.managers.reduce((sum, manager) => sum + manager.arrivals, 0)).toBe(totalArrivals);
  });
});
