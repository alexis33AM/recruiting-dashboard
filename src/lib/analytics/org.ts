import { toNumber } from "@/lib/analytics/metrics";
import type {
  ManagerOrgRow,
  OfficeDailyTrendPoint,
  OfficeDailyTrends,
  OfficeOrgRow,
  OrgAnalyticsReport,
  TeamLeaderOrgRow,
} from "@/lib/analytics/types";

const UNASSIGNED = "Unassigned";

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" ? (value as Record<string, unknown>) : null;
}

function asId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function asName(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() !== "" ? value : fallback;
}

function optionalName(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function count(value: unknown): number {
  const n = toNumber((value as number | string | undefined) ?? 0);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function normalizeOrgReport(raw: unknown): OrgAnalyticsReport {
  const root = asRecord(raw);
  const managersRaw = Array.isArray(root?.managers) ? root.managers : [];
  const teamLeadersRaw = Array.isArray(root?.teamLeaders) ? root.teamLeaders : [];
  const officesRaw = Array.isArray(root?.offices) ? root.offices : [];

  const managers: ManagerOrgRow[] = managersRaw.flatMap((row) => {
    const item = asRecord(row);
    const managerId = asId(item?.managerId);
    if (!managerId || !item) {
      return [];
    }
    return [
      {
        managerId,
        fullName: asName(item.fullName, UNASSIGNED),
        realName: optionalName(item.realName),
        isActive: item.isActive !== false,
        teamLeaderCount: count(item.teamLeaderCount),
        recruiterCount: count(item.recruiterCount),
        arrivals: count(item.arrivals),
        hired: count(item.hired),
        paid: count(item.paid),
        arrivalsPrevious: count(item.arrivalsPrevious),
        hiredPrevious: count(item.hiredPrevious),
        paidPrevious: count(item.paidPrevious),
        drugTestFirstLoadBonuses: count(item.drugTestFirstLoadBonuses),
        bonusEarnedUsd: count(item.bonusEarnedUsd),
      },
    ];
  });

  const teamLeaders: TeamLeaderOrgRow[] = teamLeadersRaw.flatMap((row) => {
    const item = asRecord(row);
    const teamLeaderId = asId(item?.teamLeaderId);
    if (!teamLeaderId || !item) {
      return [];
    }
    return [
      {
        teamLeaderId,
        fullName: asName(item.fullName, UNASSIGNED),
        realName: optionalName(item.realName),
        isActive: item.isActive !== false,
        managerId: asId(item.managerId),
        managerName: typeof item.managerName === "string" && item.managerName.trim() !== "" ? item.managerName : null,
        recruiterCount: count(item.recruiterCount),
        arrivals: count(item.arrivals),
        hired: count(item.hired),
        paid: count(item.paid),
        arrivalsPrevious: count(item.arrivalsPrevious),
        hiredPrevious: count(item.hiredPrevious),
        paidPrevious: count(item.paidPrevious),
        drugTestFirstLoadBonuses: count(item.drugTestFirstLoadBonuses),
        bonusEarnedUsd: count(item.bonusEarnedUsd),
      },
    ];
  });

  const offices: OfficeOrgRow[] = officesRaw.flatMap((row) => {
    const item = asRecord(row);
    const code = item?.code;
    if (!item || (code !== "nis" && code !== "belgrade")) {
      return [];
    }
    return [
      {
        officeId: asId(item.officeId) ?? code,
        code,
        name: asName(item.name, code === "nis" ? "Niš" : "Belgrade"),
        recruiterCount: count(item.recruiterCount),
        teamLeaderCount: count(item.teamLeaderCount),
        managerCount: count(item.managerCount),
        arrivals: count(item.arrivals),
        arrivalsPrevious: count(item.arrivalsPrevious),
        hired: count(item.hired),
        hiredPrevious: count(item.hiredPrevious),
        paid: count(item.paid),
        paidPrevious: count(item.paidPrevious),
        drugTestFirstLoadBonuses: count(item.drugTestFirstLoadBonuses),
        bonusEarnedUsd: count(item.bonusEarnedUsd),
      },
    ];
  });

  return { managers, teamLeaders, offices };
}

export function normalizeOfficeDailyTrends(raw: unknown): OfficeDailyTrends {
  const root = asRecord(raw);
  const pointsValue = Array.isArray(root?.points) ? root.points : [];
  const points: OfficeDailyTrendPoint[] = pointsValue.flatMap((row) => {
    const item = asRecord(row);
    if (!item || typeof item.date !== "string") {
      return [];
    }
    const dayIndex = count(item.dayIndex);
    return [
      {
        dayIndex,
        date: item.date,
        nisArrivals: count(item.nisArrivals),
        belgradeArrivals: count(item.belgradeArrivals),
        nisHired: count(item.nisHired),
        belgradeHired: count(item.belgradeHired),
        nisPaid: count(item.nisPaid),
        belgradePaid: count(item.belgradePaid),
      },
    ];
  });
  return { points: points.sort((a, b) => a.dayIndex - b.dayIndex) };
}

export const UNASSIGNED_LABEL = UNASSIGNED;

export function hasOfficeTrendActivity(points: OfficeDailyTrendPoint[]): boolean {
  return points.some(
    (point) =>
      point.nisArrivals > 0 ||
      point.belgradeArrivals > 0 ||
      point.nisHired > 0 ||
      point.belgradeHired > 0 ||
      point.nisPaid > 0 ||
      point.belgradePaid > 0,
  );
}
