import { describe, expect, it } from "vitest";

import { buildStandings, gapToPlaceAhead } from "@/lib/analytics/standings";
import { EXAMPLE_PREVIOUS_RECRUITERS, EXAMPLE_RECRUITERS } from "@/lib/analytics/example-preview";
import type { RecruiterPerformanceRow } from "@/lib/analytics/types";

function row(
  partial: Partial<RecruiterPerformanceRow> & Pick<RecruiterPerformanceRow, "recruiterId"> & { fullName?: string },
): RecruiterPerformanceRow {
  const { fullName, ...rest } = partial;
  const name = rest.stageName ?? fullName ?? rest.realName ?? "";
  return {
    isActive: true,
    arrivals: 0,
    hired: 0,
    paid: 0,
    drugTestFirstLoadBonuses: 0,
    bonusEarnedUsd: 0,
    stageName: name,
    realName: partial.realName ?? name,
    ...rest,
  };
}

describe("leaderboard standings", () => {
  it("ranks paid ahead of hired, and hired ahead of arrivals — never bonus", () => {
    const standings = buildStandings([
      row({ recruiterId: "mike", fullName: "Mike", arrivals: 12, hired: 0, paid: 5, drugTestFirstLoadBonuses: 40, bonusEarnedUsd: 2000 }),
      row({ recruiterId: "stefan", fullName: "Stefan", arrivals: 12, hired: 0, paid: 8 }),
      row({ recruiterId: "lena", fullName: "Lena", arrivals: 12, hired: 6, paid: 5 }),
    ]);
    expect(standings.map((item) => item.recruiterId)).toEqual(["stefan", "lena", "mike"]);
    expect(standings.map((item) => item.rank)).toEqual([1, 2, 3]);
  });

  it("lets a large arrival lead pass a small paid lead", () => {
    const standings = buildStandings([
      row({ recruiterId: "mike", fullName: "Mike", arrivals: 20, hired: 0, paid: 5 }),
      row({ recruiterId: "stefan", fullName: "Stefan", arrivals: 12, hired: 0, paid: 6 }),
    ]);
    expect(standings.map((item) => item.recruiterId)).toEqual(["mike", "stefan"]);
  });

  it("is deterministic when competitive metrics tie", () => {
    const standings = buildStandings([
      row({ recruiterId: "z", fullName: "Zed", arrivals: 1, hired: 1, paid: 1 }),
      row({ recruiterId: "a", fullName: "Ann", arrivals: 1, hired: 1, paid: 1 }),
    ]);
    expect(standings.map((item) => item.recruiterId)).toEqual(["a", "z"]);
  });

  it("computes rank movement from the previous period", () => {
    const current = [
      row({ recruiterId: "a", fullName: "Ann", arrivals: 5 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 8 }),
    ];
    const previous = [
      row({ recruiterId: "a", fullName: "Ann", arrivals: 9 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 2 }),
    ];
    const standings = buildStandings(current, previous);
    expect(standings[0]).toMatchObject({ recruiterId: "b", rank: 1, previousRank: 2, movement: 1 });
    expect(standings[1]).toMatchObject({ recruiterId: "a", rank: 2, previousRank: 1, movement: -1 });
  });

  it("can include idle recruiters for roster display without changing rank keys", () => {
    const standings = buildStandings(
      [row({ recruiterId: "idle", fullName: "Idle" }), row({ recruiterId: "busy", fullName: "Busy", arrivals: 1 })],
      [],
      { includeIdle: true },
    );
    expect(standings.map((item) => item.recruiterId)).toEqual(["busy", "idle"]);
  });

  it("hides recruiters with no current or previous performance", () => {
    const standings = buildStandings([
      row({ recruiterId: "idle", fullName: "Idle" }),
      row({ recruiterId: "busy", fullName: "Busy", arrivals: 1 }),
    ]);
    expect(standings.map((item) => item.recruiterId)).toEqual(["busy"]);
  });

  it("describes the gap to the place ahead without inventing a score", () => {
    const standings = buildStandings([
      row({ recruiterId: "b", fullName: "Bea", arrivals: 8, hired: 2 }),
      row({ recruiterId: "a", fullName: "Ann", arrivals: 5, hired: 9 }),
    ]);
    expect(gapToPlaceAhead(standings[0]!, undefined)).toBeNull();
    expect(gapToPlaceAhead(standings[1]!, standings[0])).toEqual({ metric: "hired", amount: 6 });
  });

  it("example preview people rank by arrivals then hired then paid", () => {
    const standings = buildStandings(EXAMPLE_RECRUITERS, EXAMPLE_PREVIOUS_RECRUITERS);
    expect(standings.map((item) => item.recruiterId)).toEqual([
      "preview-jax",
      "preview-kay",
      "preview-mike",
      "preview-nova",
      "preview-rex",
      "preview-skye",
      "preview-tess",
      "preview-wren",
    ]);
    expect(standings[0]).toMatchObject({ recruiterId: "preview-jax", rank: 1, movement: 1 });
    expect(standings[1]).toMatchObject({ recruiterId: "preview-kay", rank: 2, movement: -1 });
  });
});
