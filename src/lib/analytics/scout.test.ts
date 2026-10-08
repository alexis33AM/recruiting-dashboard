import { describe, expect, it } from "vitest";

import { withDisplayNames } from "@/lib/analytics/display";
import { EXAMPLE_PREVIOUS_RECRUITERS, EXAMPLE_RECRUITERS } from "@/lib/analytics/example-preview";
import { scoutRaceLines } from "@/lib/analytics/race-copy";
import { buildScoutView } from "@/lib/analytics/scout";
import { buildStandings } from "@/lib/analytics/standings";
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

function view(current: RecruiterPerformanceRow[], previous: RecruiterPerformanceRow[] = []) {
  const names = Object.fromEntries(current.map((item) => [item.recruiterId, item.stageName.split(" ")[0]!.toUpperCase()]));
  return withDisplayNames(buildStandings(current, previous), { stageNames: names });
}

describe("scout view", () => {
  it("describes #1 as the lead with the next challenger behind", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 10, hired: 8 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 8, hired: 7 }),
    ]);
    const scout = buildScoutView(rows, "a");
    expect(scout?.you.rank).toBe(1);
    expect(scout?.chase.kind).toBe("lead");
    expect(scout?.chase.sentence).toBe("Currently leading the standings.");
    expect(scout?.behind?.recruiterId).toBe("b");
    expect(scout?.watchingSentence).toBe("Ahead by 2 Hired.");
    expect(scout?.leaderSentence).toBeNull();
  });

  it("describes #2 chasing the leader without claiming a pass that ranking would not grant", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 10, hired: 8, paid: 5 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 8, hired: 7, paid: 4 }),
    ]);
    const scout = buildScoutView(rows, "b");
    expect(scout?.you.rank).toBe(2);
    expect(scout?.ahead?.recruiterId).toBe("a");
    expect(scout?.chase.kind).toBe("chase");
    expect(scout?.chase.metric).toBe("paid");
    expect(scout?.chase.amount).toBe(2);
    expect(scout?.chase.sentence).toBe("2 more Paid to move into #1");
    expect(scout?.milestone).toEqual({ metric: "paid", targetValue: 6, rank: 1 });
    expect(scout?.leaderSentence).toBe("2 Paid behind the leader");
  });

  it("says move into the next rank when catching the gap metric is enough", () => {
    const rows = view([
      row({ recruiterId: "z", fullName: "Zoe", arrivals: 8 }),
      row({ recruiterId: "a", fullName: "Ann", arrivals: 5 }),
    ]);
    const scout = buildScoutView(rows, "a");
    expect(scout?.chase.sentence).toBe("4 more Arrivals to move into #1");
    expect(scout?.milestone).toEqual({ metric: "arrivals", targetValue: 9, rank: 1 });
  });

  it("covers a middle recruiter with ahead, behind, and leader", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 9 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 6 }),
      row({ recruiterId: "c", fullName: "Cal", arrivals: 4 }),
    ]);
    const scout = buildScoutView(rows, "b");
    expect(scout?.you.rank).toBe(2);
    expect(scout?.ahead?.recruiterId).toBe("a");
    expect(scout?.behind?.recruiterId).toBe("c");
    expect(scout?.leader.recruiterId).toBe("a");
    expect(scout?.race.map((item) => item.recruiterId)).toEqual(["a", "b", "c"]);
    expect(scout?.watchingSentence).toBe("Ahead by 3 Arrivals.");
  });

  it("covers last place without a watching sentence", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 9 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 1 }),
    ]);
    const scout = buildScoutView(rows, "b");
    expect(scout?.behind).toBeNull();
    expect(scout?.watchingSentence).toBeNull();
    expect(scout?.ahead?.recruiterId).toBe("a");
  });

  it("handles a competitive-metric tie without claiming they already pass", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 4, hired: 4, paid: 4 }),
      row({ recruiterId: "z", fullName: "Zed", arrivals: 4, hired: 4, paid: 4 }),
    ]);
    const scout = buildScoutView(rows, "z");
    expect(scout?.you.rank).toBe(2);
    expect(scout?.chase.kind).toBe("tied");
    expect(scout?.chase.sentence).toBe("1 more Arrival to take #1");
    expect(scout?.milestone).toEqual({ metric: "arrivals", targetValue: 5, rank: 1 });
  });

  it("omits form when there is no previous-period performance", () => {
    const rows = view([row({ recruiterId: "a", fullName: "Ann", arrivals: 3 })]);
    expect(buildScoutView(rows, "a")?.form).toBeNull();
    expect(rows[0]?.previousRank).toBeNull();
  });

  it("returns null when there are no recruiters or the id is missing", () => {
    expect(buildScoutView([], "x")).toBeNull();
    const rows = view([row({ recruiterId: "a", fullName: "Ann", arrivals: 1 })]);
    expect(buildScoutView(rows, "missing")).toBeNull();
  });

  it("keeps a zero-metric historical recruiter honest", () => {
    const rows = view(
      [row({ recruiterId: "a", fullName: "Ann", arrivals: 2 }), row({ recruiterId: "b", fullName: "Bea" })],
      [row({ recruiterId: "b", fullName: "Bea", arrivals: 5 })],
    );
    const scout = buildScoutView(rows, "b");
    expect(scout?.you.arrivals).toBe(0);
    expect(scout?.you.rank).toBe(2);
    expect(scout?.chase.amount).toBe(3);
  });

  it("includes inactive recruiters already on the board", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 4, isActive: false }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 2 }),
    ]);
    expect(buildScoutView(rows, "a")?.you.isActive).toBe(false);
  });

  it("uses example standings without a second ranking algorithm", () => {
    const rows = withDisplayNames(buildStandings(EXAMPLE_RECRUITERS, EXAMPLE_PREVIOUS_RECRUITERS), {
      stageNames: { "preview-nova": "NOVA", "preview-mike": "MIKE", "preview-rex": "REX", "preview-jax": "JAX" },
    });
    const nova = buildScoutView(rows, "preview-nova");
    expect(nova?.you.rank).toBe(4);
    expect(nova?.ahead?.recruiterId).toBe("preview-mike");
    expect(nova?.behind?.recruiterId).toBe("preview-rex");
    expect(nova?.leader.recruiterId).toBe("preview-jax");
    expect(nova?.form?.hired.current).toBe(14);
    expect(nova?.form?.hired.previous).toBe(12);
  });
});

describe("scout race lines", () => {
  it("shows lead and next challenger for #1", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 10, hired: 8 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 8, hired: 7 }),
    ]);
    const scout = buildScoutView(rows, "a");
    expect(scout).not.toBeNull();
    expect(scoutRaceLines(scout!)).toEqual(["2 Hired lead", "Next #2 BEA"]);
  });

  it("shows take and reach lines for a middle recruiter", () => {
    const rows = view([
      row({ recruiterId: "a", fullName: "Ann", arrivals: 9 }),
      row({ recruiterId: "b", fullName: "Bea", arrivals: 6 }),
      row({ recruiterId: "c", fullName: "Cal", arrivals: 4 }),
    ]);
    const scout = buildScoutView(rows, "c");
    expect(scout).not.toBeNull();
    expect(scoutRaceLines(scout!)).toEqual(["3 Arrivals to take #2", "6 Arrivals to reach #1"]);
  });
});
