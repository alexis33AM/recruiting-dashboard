import type { RecruiterPerformanceRow } from "@/lib/analytics/types";

export type RankMetric = "arrivals" | "hired" | "paid";

export type StandingRow = RecruiterPerformanceRow & {
  rank: number;
  previousRank: number | null;
  movement: number | null;
  previousArrivals: number | null;
  previousHired: number | null;
  previousPaid: number | null;
};

/**
 * Paid is worth the most, then hired, then an arrival.
 * 1 paid = 4, 1 hired = 2, 1 arrival = 1.
 * A clear paid lead beats a hired lead, and a hired lead beats a few arrivals,
 * but a large arrival gap can still pass a small paid or hired gap.
 * Drug-test bonuses are not part of the score.
 */
const PAID_WEIGHT = 4;
const HIRED_WEIGHT = 2;

type RankableMetrics = { arrivals: number; hired: number; paid: number };

export function rankScore(row: RankableMetrics): number {
  return row.paid * PAID_WEIGHT + row.hired * HIRED_WEIGHT + row.arrivals;
}

function compareMetrics(a: RankableMetrics, b: RankableMetrics): number {
  const score = rankScore(b) - rankScore(a);
  if (score !== 0) {
    return score;
  }
  if (a.paid !== b.paid) {
    return b.paid - a.paid;
  }
  if (a.hired !== b.hired) {
    return b.hired - a.hired;
  }
  return b.arrivals - a.arrivals;
}

function comparePerformance(a: RecruiterPerformanceRow, b: RecruiterPerformanceRow): number {
  const metrics = compareMetrics(a, b);
  if (metrics !== 0) {
    return metrics;
  }
  const name = a.stageName.localeCompare(b.stageName);
  if (name !== 0) {
    return name;
  }
  return a.recruiterId.localeCompare(b.recruiterId);
}

export function hasPeriodPerformance(row: RecruiterPerformanceRow): boolean {
  return row.arrivals > 0 || row.hired > 0 || row.paid > 0 || row.drugTestFirstLoadBonuses > 0;
}

function rankRows(rows: RecruiterPerformanceRow[]): Map<string, number> {
  const ranked = [...rows].sort(comparePerformance);
  return new Map(ranked.map((row, index) => [row.recruiterId, index + 1]));
}

/**
 * Presentation ranking only. Does not change analytics totals.
 * Score: Paid, then Hired, then Arrivals. Bonus is never a sort key.
 */
export function buildStandings(
  current: RecruiterPerformanceRow[],
  previous: RecruiterPerformanceRow[] = [],
  options: { includeIdle?: boolean } = {},
): StandingRow[] {
  const previousById = new Map(previous.map((row) => [row.recruiterId, row]));
  const visible = current.filter((row) => {
    if (options.includeIdle) {
      return true;
    }
    const prior = previousById.get(row.recruiterId);
    return hasPeriodPerformance(row) || (prior ? hasPeriodPerformance(prior) : false);
  });

  const currentRanks = rankRows(visible);
  const previousRanks = rankRows(
    visible.map((row) => previousById.get(row.recruiterId) ?? { ...row, arrivals: 0, hired: 0, paid: 0, drugTestFirstLoadBonuses: 0, bonusEarnedUsd: 0 }),
  );

  return [...visible]
    .sort(comparePerformance)
    .map((row) => {
      const rank = currentRanks.get(row.recruiterId) ?? 0;
      const prior = previousById.get(row.recruiterId);
      const previousRank = prior && hasPeriodPerformance(prior) ? (previousRanks.get(row.recruiterId) ?? null) : null;
      const movement = previousRank === null ? null : previousRank - rank;
      return {
        ...row,
        rank,
        previousRank,
        movement,
        previousArrivals: prior ? prior.arrivals : null,
        previousHired: prior ? prior.hired : null,
        previousPaid: prior ? prior.paid : null,
      };
    });
}

export function rankWithMetrics(
  rows: RecruiterPerformanceRow[],
  recruiterId: string,
  metrics: { arrivals: number; hired: number; paid: number },
): number {
  const adjusted = rows.map((row) => (row.recruiterId === recruiterId ? { ...row, ...metrics } : row));
  return rankRows(adjusted).get(recruiterId) ?? 0;
}

export type RankGap = {
  metric: "arrivals" | "hired" | "paid";
  amount: number;
};

const GAP_METRICS: Array<RankGap["metric"]> = ["paid", "hired", "arrivals"];

/** Fewest of the highest-priority metric the row is behind on that actually passes `ahead`. */
export function gapToPlaceAheadMetrics(
  row: { arrivals: number; hired: number; paid: number },
  ahead: { arrivals: number; hired: number; paid: number } | undefined,
): RankGap | null {
  if (!ahead || compareMetrics(row, ahead) <= 0) {
    return null;
  }
  for (const metric of GAP_METRICS) {
    if (row[metric] >= ahead[metric]) {
      continue;
    }
    const amount = amountToPass(row, ahead, metric);
    if (amount !== null) {
      return { metric, amount };
    }
  }
  return null;
}

function amountToPass(
  row: RankableMetrics,
  ahead: RankableMetrics,
  metric: RankGap["metric"],
): number | null {
  for (let amount = 1; amount <= 500; amount += 1) {
    const next = { ...row, [metric]: row[metric] + amount };
    if (compareMetrics(next, ahead) < 0) {
      return amount;
    }
  }
  return null;
}

/** Presentation only: what the ranked recruiter needs to pass the row immediately ahead. */
export function gapToPlaceAhead(row: StandingRow, ahead: StandingRow | undefined): RankGap | null {
  return gapToPlaceAheadMetrics(row, ahead);
}
