import { describe, expect, it } from "vitest";

import {
  normalizeCompetition,
  rankNamedCounts,
  streakBoard,
  teamContribution,
} from "@/lib/analytics/competition";
import { orgGapToAhead, orgGapToLeader, orgChallengerLead, buildTeamLeaderStandings } from "@/lib/analytics/org-standings";
import type { TeamLeaderOrgRow } from "@/lib/analytics/types";

function leader(partial: Partial<TeamLeaderOrgRow> & Pick<TeamLeaderOrgRow, "teamLeaderId" | "fullName" | "arrivals">): TeamLeaderOrgRow {
  return {
    isActive: true,
    managerId: null,
    managerName: null,
    recruiterCount: 5,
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

describe("competition read model", () => {
  it("drops empty counts and ranks a single metric without a composite score", () => {
    const snapshot = normalizeCompetition({
      today: {
        arrivals: [
          { recruiterId: "b", fullName: "Bea", count: 2 },
          { recruiterId: "a", fullName: "Ann", count: 5 },
          { recruiterId: "c", fullName: "Cal", count: 0 },
        ],
        hired: [],
      },
      last7: { arrivals: [], hired: [], paid: [] },
      streaks: [{ recruiterId: "a", hiredDays: 4 }, { recruiterId: "b", hiredDays: 0 }],
      personalBest: [{ recruiterId: "a", currentHired: 27, bestHired: 31, windowDays: 30 }],
      assignments: [{ recruiterId: "a", teamLeaderId: "tl", teamLeaderName: "Marko", managerId: null }],
    });
    expect(snapshot.today.arrivals.map((row) => row.recruiterId)).toEqual(["b", "a"]);
    expect(rankNamedCounts(snapshot.today.arrivals).map((row) => row.recruiterId)).toEqual(["a", "b"]);
    expect(snapshot.streaks).toEqual({ a: 4 });
    expect(streakBoard(snapshot.streaks, [{ recruiterId: "a", fullName: "Ann" }, { recruiterId: "missing", fullName: "Nope" }])).toEqual([
      { recruiterId: "a", fullName: "Ann", count: 4 },
    ]);
    expect(snapshot.personalBest.a).toMatchObject({ currentHired: 27, bestHired: 31 });
  });

  it("computes team contribution as a share, not a ranking", () => {
    const contribution = teamContribution(
      { recruiterId: "a", arrivals: 10, hired: 7, paid: 2, teamLeaderId: "tl" },
      [leader({ teamLeaderId: "tl", fullName: "Marko", arrivals: 31, hired: 18, paid: 7 })],
    );
    expect(contribution?.hiredShare).toBe(39);
    expect(contribution?.teamHired).toBe(18);
  });

  it("uses Arrivals then Hired then Paid for team gaps", () => {
    const rows = buildTeamLeaderStandings([
      leader({ teamLeaderId: "a", fullName: "A", arrivals: 20, hired: 20 }),
      leader({ teamLeaderId: "b", fullName: "B", arrivals: 18, hired: 18 }),
    ]);
    const second = rows[1]!;
    expect(orgGapToAhead(second, rows)).toEqual({ metric: "arrivals", amount: 2 });
    expect(orgGapToLeader(second, rows)).toEqual({ metric: "arrivals", amount: 2 });
    expect(orgChallengerLead(rows[0]!, rows)).toEqual({ metric: "arrivals", amount: 2 });
  });
});
