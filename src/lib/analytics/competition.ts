import { toNumber } from "@/lib/analytics/metrics";
import type { TeamLeaderOrgRow } from "@/lib/analytics/types";

export type NamedCount = {
  recruiterId: string;
  fullName: string;
  count: number;
};

export type RankedCount = NamedCount & { rank: number };

export type RecruiterAssignment = {
  recruiterId: string;
  teamLeaderId: string;
  teamLeaderName: string;
  managerId: string | null;
};

export type PersonalBestHired = {
  recruiterId: string;
  currentHired: number;
  bestHired: number;
  windowDays: number;
};

export type CompetitionSnapshot = {
  today: { arrivals: NamedCount[]; hired: NamedCount[] };
  last7: { arrivals: NamedCount[]; hired: NamedCount[]; paid: NamedCount[] };
  streaks: Record<string, number>;
  personalBest: Record<string, PersonalBestHired>;
  assignments: Record<string, RecruiterAssignment>;
};

export const EMPTY_COMPETITION: CompetitionSnapshot = {
  today: { arrivals: [], hired: [] },
  last7: { arrivals: [], hired: [], paid: [] },
  streaks: {},
  personalBest: {},
  assignments: {},
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function count(value: unknown): number {
  const n = toNumber((value as number | string | undefined) ?? 0);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function namedCounts(value: unknown): NamedCount[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value.flatMap((row) => {
    const item = asRecord(row);
    const recruiterId = asId(item?.recruiterId);
    const fullName = typeof item?.fullName === "string" ? item.fullName : "";
    if (!item || !recruiterId || fullName.trim() === "") {
      return [];
    }
    const n = count(item.count);
    if (n <= 0) {
      return [];
    }
    return [{ recruiterId, fullName, count: n }];
  });
}

export function streakBoard(
  streaks: Record<string, number>,
  names: { recruiterId: string; fullName: string }[],
): NamedCount[] {
  const nameById = new Map(names.map((row) => [row.recruiterId, row.fullName]));
  return Object.entries(streaks).flatMap(([recruiterId, days]) => {
    const fullName = nameById.get(recruiterId);
    if (!fullName || days <= 0) {
      return [];
    }
    return [{ recruiterId, fullName, count: days }];
  });
}

export function rankNamedCounts(rows: NamedCount[]): RankedCount[] {
  return [...rows]
    .sort((a, b) => {
      if (a.count !== b.count) {
        return b.count - a.count;
      }
      const name = a.fullName.localeCompare(b.fullName);
      if (name !== 0) {
        return name;
      }
      return a.recruiterId.localeCompare(b.recruiterId);
    })
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

export function normalizeCompetition(raw: unknown): CompetitionSnapshot {
  const root = asRecord(raw);
  const today = asRecord(root?.today);
  const last7 = asRecord(root?.last7);
  const streaksRaw = Array.isArray(root?.streaks) ? root.streaks : [];
  const bestRaw = Array.isArray(root?.personalBest) ? root.personalBest : [];
  const assignmentsRaw = Array.isArray(root?.assignments) ? root.assignments : [];

  const streaks: Record<string, number> = {};
  for (const row of streaksRaw) {
    const item = asRecord(row);
    const recruiterId = asId(item?.recruiterId);
    const days = count(item?.hiredDays);
    if (recruiterId && days > 0) {
      streaks[recruiterId] = days;
    }
  }

  const personalBest: Record<string, PersonalBestHired> = {};
  for (const row of bestRaw) {
    const item = asRecord(row);
    const recruiterId = asId(item?.recruiterId);
    if (!recruiterId || !item) {
      continue;
    }
    personalBest[recruiterId] = {
      recruiterId,
      currentHired: count(item.currentHired),
      bestHired: count(item.bestHired),
      windowDays: Math.max(1, count(item.windowDays)),
    };
  }

  const assignments: Record<string, RecruiterAssignment> = {};
  for (const row of assignmentsRaw) {
    const item = asRecord(row);
    const recruiterId = asId(item?.recruiterId);
    const teamLeaderId = asId(item?.teamLeaderId);
    const teamLeaderName = typeof item?.teamLeaderName === "string" ? item.teamLeaderName : "";
    if (!item || !recruiterId || !teamLeaderId || teamLeaderName.trim() === "") {
      continue;
    }
    assignments[recruiterId] = {
      recruiterId,
      teamLeaderId,
      teamLeaderName,
      managerId: asId(item.managerId),
    };
  }

  return {
    today: {
      arrivals: namedCounts(today?.arrivals),
      hired: namedCounts(today?.hired),
    },
    last7: {
      arrivals: namedCounts(last7?.arrivals),
      hired: namedCounts(last7?.hired),
      paid: namedCounts(last7?.paid),
    },
    streaks,
    personalBest,
    assignments,
  };
}

export function teamContribution(
  recruiter: { recruiterId: string; arrivals: number; hired: number; paid: number; teamLeaderId: string | null },
  teamLeaders: TeamLeaderOrgRow[],
): {
  teamName: string;
  recruiterCount: number;
  teamArrivals: number;
  teamHired: number;
  teamPaid: number;
  arrivalsShare: number | null;
  hiredShare: number | null;
  paidShare: number | null;
} | null {
  if (!recruiter.teamLeaderId) {
    return null;
  }
  const team = teamLeaders.find((row) => row.teamLeaderId === recruiter.teamLeaderId);
  if (!team) {
    return null;
  }
  return {
    teamName: team.fullName,
    recruiterCount: team.recruiterCount,
    teamArrivals: team.arrivals,
    teamHired: team.hired,
    teamPaid: team.paid,
    arrivalsShare: share(recruiter.arrivals, team.arrivals),
    hiredShare: share(recruiter.hired, team.hired),
    paidShare: share(recruiter.paid, team.paid),
  };
}

function share(part: number, total: number): number | null {
  if (total <= 0) {
    return null;
  }
  return Math.round((part / total) * 100);
}

export function assignmentDisplayMaps(assignments: Record<string, RecruiterAssignment>): {
  teamLeaders: Record<string, string>;
  teamLeaderIds: Record<string, string>;
} {
  const teamLeaders: Record<string, string> = {};
  const teamLeaderIds: Record<string, string> = {};
  for (const row of Object.values(assignments)) {
    teamLeaders[row.recruiterId] = row.teamLeaderName;
    teamLeaderIds[row.recruiterId] = row.teamLeaderId;
  }
  return { teamLeaders, teamLeaderIds };
}
