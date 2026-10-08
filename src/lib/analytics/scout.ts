import { compareMetric } from "@/lib/analytics/metrics";
import type { StandingsViewRow } from "@/lib/analytics/display";
import { gapToPlaceAhead, rankWithMetrics, type RankMetric } from "@/lib/analytics/standings";
import type { MetricComparison } from "@/lib/analytics/types";

export const RANK_METRIC_LABEL: Record<RankMetric, string> = {
  arrivals: "Arrivals",
  hired: "Hired",
  paid: "Paid",
};

export function metricValue(row: { arrivals: number; hired: number; paid: number }, metric: RankMetric): number {
  return row[metric];
}

export function metricsTied(
  a: { arrivals: number; hired: number; paid: number },
  b: { arrivals: number; hired: number; paid: number },
): boolean {
  return a.arrivals === b.arrivals && a.hired === b.hired && a.paid === b.paid;
}

export type ScoutChase = {
  kind: "lead" | "tied" | "chase";
  metric: RankMetric | null;
  yourValue: number | null;
  theirValue: number | null;
  amount: number | null;
  sentence: string;
};

export type ScoutMilestone = {
  metric: RankMetric;
  targetValue: number;
  rank: number;
};

export type ScoutView = {
  you: StandingsViewRow;
  ahead: StandingsViewRow | null;
  behind: StandingsViewRow | null;
  leader: StandingsViewRow;
  race: StandingsViewRow[];
  chase: ScoutChase;
  milestone: ScoutMilestone | null;
  watchingSentence: string | null;
  leaderSentence: string | null;
  challenger: {
    metric: RankMetric;
    amount: number;
    yourValue: number;
    theirValue: number;
  } | null;
  form: { arrivals: MetricComparison; hired: MetricComparison } | null;
};

function neighbors(rows: StandingsViewRow[], index: number) {
  return {
    ahead: index > 0 ? (rows[index - 1] ?? null) : null,
    behind: index < rows.length - 1 ? (rows[index + 1] ?? null) : null,
    leader: rows[0] ?? null,
  };
}

function raceSlice(you: StandingsViewRow, ahead: StandingsViewRow | null, behind: StandingsViewRow | null): StandingsViewRow[] {
  return [ahead, you, behind].filter((row): row is StandingsViewRow => row !== null);
}

function gapSentence(
  amount: number,
  metric: RankMetric,
  outcome: "take" | "catch",
  ahead: StandingsViewRow,
): string {
  const unit = RANK_METRIC_LABEL[metric];
  const more = `${amount} more ${unit}`;
  if (outcome === "take") {
    return `${more} to move into #${ahead.rank}`;
  }
  return `${more} to catch ${ahead.stageName}`;
}

function singularArrivalFix(sentence: string): string {
  return sentence
    .replace("1 more Arrivals", "1 more Arrival")
    .replace("1 Arrivals", "1 Arrival");
}

export function describeChase(you: StandingsViewRow, ahead: StandingsViewRow | null, rows: StandingsViewRow[]): ScoutChase {
  if (!ahead) {
    return {
      kind: "lead",
      metric: null,
      yourValue: null,
      theirValue: null,
      amount: null,
      sentence: "Currently leading the standings.",
    };
  }

  if (metricsTied(you, ahead)) {
    const next = rankWithMetrics(rows, you.recruiterId, {
      arrivals: you.arrivals + 1,
      hired: you.hired,
      paid: you.paid,
    });
    return {
      kind: "tied",
      metric: "arrivals",
      yourValue: you.arrivals,
      theirValue: ahead.arrivals,
      amount: 1,
      sentence: singularArrivalFix(
        next <= ahead.rank
          ? `1 more Arrival to take #${ahead.rank}`
          : `Tied with ${ahead.stageName} on Arrivals, Hired, and Paid.`,
      ),
    };
  }

  const gap = gapToPlaceAhead(you, ahead);
  if (!gap) {
    return {
      kind: "tied",
      metric: null,
      yourValue: null,
      theirValue: null,
      amount: null,
      sentence: `Tied with ${ahead.stageName} on Arrivals, Hired, and Paid.`,
    };
  }

  const catchMetrics = {
    arrivals: you.arrivals,
    hired: you.hired,
    paid: you.paid,
    [gap.metric]: metricValue(you, gap.metric) + gap.amount,
  };
  const catchRank = rankWithMetrics(rows, you.recruiterId, catchMetrics);
  const takes = catchRank < you.rank;
  return {
    kind: "chase",
    metric: gap.metric,
    yourValue: metricValue(you, gap.metric),
    theirValue: metricValue(ahead, gap.metric),
    amount: gap.amount,
    sentence: singularArrivalFix(gapSentence(gap.amount, gap.metric, takes ? "take" : "catch", ahead)),
  };
}

export function describeMilestone(
  you: StandingsViewRow,
  ahead: StandingsViewRow | null,
  rows: StandingsViewRow[],
  chase: ScoutChase,
): ScoutMilestone | null {
  if (!ahead) {
    return null;
  }
  if (chase.kind === "tied" && chase.metric) {
    const targetValue = metricValue(you, chase.metric) + 1;
    const rank = rankWithMetrics(rows, you.recruiterId, {
      arrivals: you.arrivals,
      hired: you.hired,
      paid: you.paid,
      [chase.metric]: targetValue,
    });
    if (rank < you.rank) {
      return { metric: chase.metric, targetValue, rank };
    }
    return null;
  }
  if (chase.kind !== "chase" || !chase.metric || chase.amount === null) {
    return null;
  }
  const catchValue = metricValue(you, chase.metric) + chase.amount;
  const catchRank = rankWithMetrics(rows, you.recruiterId, {
    arrivals: you.arrivals,
    hired: you.hired,
    paid: you.paid,
    [chase.metric]: catchValue,
  });
  if (catchRank < you.rank) {
    return { metric: chase.metric, targetValue: catchValue, rank: catchRank };
  }
  const passValue = catchValue + 1;
  const passRank = rankWithMetrics(rows, you.recruiterId, {
    arrivals: you.arrivals,
    hired: you.hired,
    paid: you.paid,
    [chase.metric]: passValue,
  });
  if (passRank < you.rank) {
    return { metric: chase.metric, targetValue: passValue, rank: passRank };
  }
  return null;
}

function watchingSentence(you: StandingsViewRow, behind: StandingsViewRow | null): string | null {
  if (!behind) {
    return null;
  }
  if (metricsTied(you, behind)) {
    return `Tied with ${behind.stageName} on Arrivals, Hired, and Paid. Ranked ahead on name order.`;
  }
  const gap = gapToPlaceAhead(behind, you);
  if (!gap) {
    return `Ranked ahead of ${behind.stageName}.`;
  }
  const label = gap.amount === 1 && gap.metric === "arrivals" ? "Arrival" : RANK_METRIC_LABEL[gap.metric];
  return `Ahead by ${gap.amount} ${label}.`;
}

function leaderSentence(you: StandingsViewRow, leader: StandingsViewRow): string | null {
  if (you.recruiterId === leader.recruiterId) {
    return null;
  }
  if (metricsTied(you, leader)) {
    return `Tied with ${leader.stageName} on Arrivals, Hired, and Paid.`;
  }
  const gap = gapToPlaceAhead(you, leader);
  if (!gap) {
    return null;
  }
  const label = gap.amount === 1 && gap.metric === "arrivals" ? "Arrival" : RANK_METRIC_LABEL[gap.metric];
  return `${gap.amount} ${label} behind the leader`;
}

function challengerLead(you: StandingsViewRow, behind: StandingsViewRow | null) {
  if (!behind) {
    return null;
  }
  const gap = gapToPlaceAhead(behind, you);
  if (!gap) {
    return null;
  }
  return {
    metric: gap.metric,
    amount: gap.amount,
    yourValue: metricValue(you, gap.metric),
    theirValue: metricValue(behind, gap.metric),
  };
}

function formFrom(you: StandingsViewRow): ScoutView["form"] {
  if (you.previousArrivals === null || you.previousHired === null) {
    return null;
  }
  return {
    arrivals: compareMetric(you.arrivals, you.previousArrivals),
    hired: compareMetric(you.hired, you.previousHired),
  };
}

export function buildScoutView(rows: StandingsViewRow[], recruiterId: string): ScoutView | null {
  const index = rows.findIndex((row) => row.recruiterId === recruiterId);
  const you = rows[index];
  if (!you || !rows[0]) {
    return null;
  }
  const { ahead, behind, leader } = neighbors(rows, index);
  if (!leader) {
    return null;
  }
  const chase = describeChase(you, ahead, rows);
  return {
    you,
    ahead,
    behind,
    leader,
    race: raceSlice(you, ahead, behind),
    chase,
    milestone: describeMilestone(you, ahead, rows, chase),
    watchingSentence: watchingSentence(you, behind),
    leaderSentence: leaderSentence(you, leader),
    challenger: you.rank === 1 ? challengerLead(you, behind) : null,
    form: formFrom(you),
  };
}
