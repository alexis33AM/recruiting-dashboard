import { describe, expect, it } from "vitest";

import {
  displayManagerName,
  buildManagerStandings,
  buildOfficeStandings,
  buildTeamLeaderStandings,
  metricLead,
  officeMargin,
  officeMoment,
} from "@/lib/analytics/org-standings";
import type { ManagerOrgRow, OfficeOrgRow, TeamLeaderOrgRow } from "@/lib/analytics/types";
import { normalizeOrgReport } from "@/lib/analytics/org";

function manager(partial: Partial<ManagerOrgRow> & Pick<ManagerOrgRow, "managerId" | "fullName" | "arrivals">): ManagerOrgRow {
  return {
    isActive: true,
    teamLeaderCount: 0,
    recruiterCount: 0,
    hired: 0,
    paid: 0,
    arrivalsPrevious: 0,
    hiredPrevious: 0,
    paidPrevious: 0,
    drugTestFirstLoadBonuses: 0,
    bonusEarnedUsd: 0,
    ...partial,
  };
}

function leader(
  partial: Partial<TeamLeaderOrgRow> & Pick<TeamLeaderOrgRow, "teamLeaderId" | "fullName" | "arrivals">,
): TeamLeaderOrgRow {
  return {
    isActive: true,
    managerId: null,
    managerName: null,
    recruiterCount: 0,
    hired: 0,
    paid: 0,
    arrivalsPrevious: 0,
    hiredPrevious: 0,
    paidPrevious: 0,
    drugTestFirstLoadBonuses: 0,
    bonusEarnedUsd: 0,
    ...partial,
  };
}

function office(
  partial: Partial<OfficeOrgRow> & Pick<OfficeOrgRow, "officeId" | "code" | "name" | "arrivals">,
): OfficeOrgRow {
  return {
    recruiterCount: 0,
    teamLeaderCount: 0,
    managerCount: 0,
    hired: 0,
    paid: 0,
    arrivalsPrevious: 0,
    hiredPrevious: 0,
    paidPrevious: 0,
    drugTestFirstLoadBonuses: 0,
    bonusEarnedUsd: 0,
    ...partial,
  };
}

describe("organization standings", () => {
  it("ranks managers by arrivals then hired then paid, not by headcount", () => {
    const rows = buildManagerStandings([
      manager({ managerId: "a", fullName: "Large Roster", arrivals: 10, hired: 8, recruiterCount: 40, teamLeaderCount: 5 }),
      manager({ managerId: "b", fullName: "Small Roster", arrivals: 12, hired: 4, recruiterCount: 8, teamLeaderCount: 2 }),
    ]);
    expect(rows.map((row) => row.fullName)).toEqual(["Small Roster", "Large Roster"]);
    expect(rows[0]?.rank).toBe(1);
  });

  it("hides team leaders with no current or previous performance", () => {
    const rows = buildTeamLeaderStandings([
      leader({ teamLeaderId: "idle", fullName: "Idle", arrivals: 0 }),
      leader({ teamLeaderId: "active", fullName: "Active", arrivals: 3 }),
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.fullName).toBe("Active");
  });

  it("does not invent manager names", () => {
    expect(displayManagerName(null)).toBe("Unassigned");
    expect(displayManagerName("")).toBe("Unassigned");
    expect(displayManagerName("Sarah Williams")).toBe("Sarah Williams");
  });

  it("ranks offices by arrivals then hired then paid", () => {
    const rows = buildOfficeStandings([
      office({ officeId: "n", code: "nis", name: "Niš", arrivals: 10, hired: 9, paid: 8 }),
      office({ officeId: "b", code: "belgrade", name: "Belgrade", arrivals: 12, hired: 4, paid: 1 }),
    ]);
    expect(rows.map((row) => row.code)).toEqual(["belgrade", "nis"]);
    expect(rows[0]?.rank).toBe(1);
  });

  it("states which office leads each metric and by how much", () => {
    expect(officeMargin("Arrivals", 221, 334)).toEqual({
      label: "Arrivals",
      lead: "belgrade",
      amount: 113,
      line: "Belgrade +113",
    });
    expect(officeMargin("Hired", 40, 36).line).toBe("Niš +4");
    expect(officeMargin("Paid", 12, 12).line).toBe("Level");
  });

  it("writes a period-aware office moment without a composite score", () => {
    expect(metricLead(58, 63)).toBe("belgrade");
    expect(officeMoment("Today", "belgrade", "belgrade", "belgrade")).toBe("Today · Belgrade is ahead");
    expect(officeMoment("This month", "nis", "belgrade", "tie")).toBe("This month · Belgrade is better on Hired");
  });

  it("keeps only nis and belgrade offices from the read model", () => {
    const report = normalizeOrgReport({
      managers: [],
      teamLeaders: [],
      offices: [
        { officeId: "1", code: "nis", name: "Niš", arrivals: 2, hired: 1, paid: 0 },
        { officeId: "2", code: "other", name: "Other", arrivals: 9, hired: 9, paid: 9 },
        { officeId: "3", code: "belgrade", name: "Belgrade", arrivals: 4, hired: 3, paid: 1 },
      ],
    });
    expect(report.offices.map((office) => office.code)).toEqual(["nis", "belgrade"]);
  });
});
