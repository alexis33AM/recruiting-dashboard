import { UNASSIGNED_LABEL } from "@/lib/analytics/org";
import type { ManagerOrgRow, OfficeOrgRow, TeamLeaderOrgRow } from "@/lib/analytics/types";
import { type RankGap } from "@/lib/analytics/standings";

export type OrgStandingRow<T> = T & {
  rank: number;
  previousRank: number | null;
  movement: number | null;
};

type Rankable = {
  arrivals: number;
  hired: number;
  paid: number;
  drugTestFirstLoadBonuses: number;
};

function comparePerformance(a: Rankable & { fullName: string; id: string }, b: Rankable & { fullName: string; id: string }): number {
  if (a.arrivals !== b.arrivals) {
    return b.arrivals - a.arrivals;
  }
  if (a.hired !== b.hired) {
    return b.hired - a.hired;
  }
  if (a.paid !== b.paid) {
    return b.paid - a.paid;
  }
  const name = a.fullName.localeCompare(b.fullName);
  if (name !== 0) {
    return name;
  }
  return a.id.localeCompare(b.id);
}

export function hasOrgPeriodPerformance(row: Rankable): boolean {
  return row.arrivals > 0 || row.hired > 0 || row.paid > 0 || row.drugTestFirstLoadBonuses > 0;
}

function rankMap(rows: Array<Rankable & { fullName: string; id: string }>): Map<string, number> {
  return new Map([...rows].sort(comparePerformance).map((row, index) => [row.id, index + 1]));
}

function buildRanked<T extends Rankable & { fullName: string }>(
  rows: T[],
  idOf: (row: T) => string,
  previousOf: (row: T) => Rankable,
): OrgStandingRow<T>[] {
  const withId = rows.map((row) => ({ ...row, id: idOf(row) }));
  const visible = withId.filter((row) => hasOrgPeriodPerformance(row) || hasOrgPeriodPerformance(previousOf(row)));
  const currentRanks = rankMap(visible);
  const previousRanks = rankMap(
    visible.map((row) => {
      const prior = previousOf(row);
      return {
        ...row,
        arrivals: prior.arrivals,
        hired: prior.hired,
        paid: prior.paid,
        drugTestFirstLoadBonuses: prior.drugTestFirstLoadBonuses,
      };
    }),
  );

  return [...visible]
    .sort(comparePerformance)
    .map((row) => {
      const rank = currentRanks.get(row.id) ?? 0;
      const prior = previousOf(row);
      const previousRank = hasOrgPeriodPerformance(prior) ? (previousRanks.get(row.id) ?? null) : null;
      const movement = previousRank === null ? null : previousRank - rank;
      return { ...row, rank, previousRank, movement };
    });
}

export function buildManagerStandings(rows: ManagerOrgRow[]): OrgStandingRow<ManagerOrgRow>[] {
  return buildRanked(rows, (row) => row.managerId, (row) => ({
    arrivals: row.arrivalsPrevious,
    hired: row.hiredPrevious,
    paid: row.paidPrevious,
    drugTestFirstLoadBonuses: 0,
  }));
}

export function buildTeamLeaderStandings(rows: TeamLeaderOrgRow[]): OrgStandingRow<TeamLeaderOrgRow>[] {
  return buildRanked(rows, (row) => row.teamLeaderId, (row) => ({
    arrivals: row.arrivalsPrevious,
    hired: row.hiredPrevious,
    paid: row.paidPrevious,
    drugTestFirstLoadBonuses: 0,
  }));
}

export type OfficeStandingRow = OrgStandingRow<OfficeOrgRow & { fullName: string }>;

export function buildOfficeStandings(rows: OfficeOrgRow[]): OfficeStandingRow[] {
  return buildRanked(
    rows.map((row) => ({ ...row, fullName: row.name })),
    (row) => row.officeId,
    (row) => ({
      arrivals: row.arrivalsPrevious,
      hired: row.hiredPrevious,
      paid: row.paidPrevious,
      drugTestFirstLoadBonuses: 0,
    }),
  );
}

export type OfficeLead = "nis" | "belgrade" | "tie";

export function metricLead(nis: number, belgrade: number): OfficeLead {
  if (nis > belgrade) {
    return "nis";
  }
  if (belgrade > nis) {
    return "belgrade";
  }
  return "tie";
}

export type OfficeMargin = {
  label: "Arrivals" | "Hired" | "Paid";
  lead: OfficeLead;
  amount: number;
  line: string;
};

export function officeMargin(label: OfficeMargin["label"], nis: number, belgrade: number): OfficeMargin {
  const lead = metricLead(nis, belgrade);
  const amount = Math.abs(belgrade - nis);
  if (lead === "tie") {
    return { label, lead, amount: 0, line: "Level" };
  }
  const name = lead === "belgrade" ? "Belgrade" : "Niš";
  return { label, lead, amount, line: `${name} +${amount}` };
}

export function officeByCode(offices: OfficeOrgRow[], code: "nis" | "belgrade"): OfficeOrgRow | null {
  return offices.find((office) => office.code === code) ?? null;
}

export function officeMoment(
  periodLabel: string,
  arrivals: OfficeLead,
  hired: OfficeLead,
  paid: OfficeLead,
): string {
  const headline = officeHeadline(arrivals, hired, paid);
  if (headline === "belgrade") {
    return `${periodLabel} · Belgrade is ahead`;
  }
  if (headline === "nis") {
    return `${periodLabel} · Niš is ahead`;
  }
  if (hired === "belgrade") {
    return `${periodLabel} · Belgrade is better on Hired`;
  }
  if (hired === "nis") {
    return `${periodLabel} · Niš is better on Hired`;
  }
  if (arrivals === "belgrade") {
    return `${periodLabel} · Belgrade is better on Arrivals`;
  }
  if (arrivals === "nis") {
    return `${periodLabel} · Niš is better on Arrivals`;
  }
  return `${periodLabel} · Split lead`;
}

export function officeHeadline(arrivals: OfficeLead, hired: OfficeLead, paid: OfficeLead): OfficeLead {
  const scores = { nis: 0, belgrade: 0, tie: 0 };
  scores[arrivals] += 1;
  scores[hired] += 1;
  scores[paid] += 1;
  if (scores.nis > scores.belgrade) {
    return "nis";
  }
  if (scores.belgrade > scores.nis) {
    return "belgrade";
  }
  return "tie";
}

export function displayManagerName(name: string | null): string {
  return name && name.trim() !== "" ? name : UNASSIGNED_LABEL;
}

function orgMetricGap(row: Rankable, ahead: Rankable | undefined): RankGap | null {
  if (!ahead) {
    return null;
  }
  if (ahead.arrivals > row.arrivals) {
    return { metric: "arrivals", amount: ahead.arrivals - row.arrivals };
  }
  if (ahead.hired > row.hired) {
    return { metric: "hired", amount: ahead.hired - row.hired };
  }
  if (ahead.paid > row.paid) {
    return { metric: "paid", amount: ahead.paid - row.paid };
  }
  return null;
}

export function orgGapToAhead<T extends Rankable>(
  row: OrgStandingRow<T>,
  rows: OrgStandingRow<T>[],
): RankGap | null {
  const index = rows.indexOf(row);
  if (index <= 0) {
    return null;
  }
  return orgMetricGap(row, rows[index - 1]);
}

export function orgGapToLeader<T extends Rankable>(
  row: OrgStandingRow<T>,
  rows: OrgStandingRow<T>[],
): RankGap | null {
  const leader = rows[0];
  if (!leader || leader.rank === row.rank) {
    return null;
  }
  return orgMetricGap(row, leader);
}

export function orgChallengerLead<T extends Rankable>(
  leader: OrgStandingRow<T>,
  rows: OrgStandingRow<T>[],
): RankGap | null {
  const challenger = rows[1];
  if (!challenger) {
    return null;
  }
  return orgMetricGap(challenger, leader);
}

