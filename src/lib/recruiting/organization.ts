import { recruiterPreviewId } from "@/lib/analytics/roster-preview";
import type {
  ManagerOrgRow,
  OfficeOrgRow,
  OrgAnalyticsReport,
  RecruiterPerformanceRow,
  TeamLeaderOrgRow,
} from "@/lib/analytics/types";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

export const ORG_MANAGERS = [
  { id: "mgr-ross-hall", fullName: "Ross Hall", realName: "Stefan Stancul", officeId: "office-belgrade" },
  { id: "mgr-aleksa", fullName: "Aleksa", realName: "Aleksa Milenkovic", officeId: "office-nis" },
  { id: "mgr-stacy", fullName: "Stacy Adams", realName: "Snezana Arsic", officeId: "office-nis" },
] as const;

const MANAGER_ID = "mgr-ross-hall";
const ALEKSA_ID = "mgr-aleksa";
const STACY_ID = "mgr-stacy";

export const ORG_TEAM_LEADERS = [
  {
    id: "tl-ema-ross",
    fullName: "Ema Ross",
    realName: "Jelena Sarunac",
    managerId: MANAGER_ID,
    members: [
      "Ema Ross",
      "Enzo Garcia",
      "Sreff Wolf",
      "Lana Brooks",
      "Ray Stinson",
      "Shane Hillson",
      "Zoe Walker",
      "Kane Brown",
      "Blake Hill",
      "Daniel McHugh",
    ],
  },
  {
    id: "tl-hugo-jensen",
    fullName: "Hugo Jensen",
    realName: "Ivan Radosavovic",
    managerId: MANAGER_ID,
    members: [
      "Hugo Jensen",
      "Austin Smith",
      "Jake Lawson",
      "Alexis Murphy",
      "Trey Parker",
      "Bella Rose",
      "Tommy Martinez",
      "Mimi June",
      "Frankie Smith",
      "Chris Redfield",
    ],
  },
  {
    id: "tl-damon-black",
    fullName: "Damon Black",
    realName: "Andrej Simic",
    managerId: MANAGER_ID,
    members: [
      "Damon Black",
      "Zane Smith",
      "Steve Stone",
      "Dylan Drake",
      "Dave Reed",
      "Abel Jones",
      "Harry White",
      "Mario Jones",
      "Mark White",
      "Henry Allen",
      "Cliff Burton",
      "Tristan Thompson",
    ],
  },
  {
    id: "tl-millie-scavelli",
    fullName: "Millie Scavelli",
    realName: "Milica Stosic",
    managerId: MANAGER_ID,
    members: [
      "Millie Scavelli",
      "Ena Crowe",
      "Richard Smith",
      "Leo Hills",
      "Mason Hill",
      "Peyton Deck",
      "Nicholas Cooper",
      "William Hill",
      "Jackie Accardo",
    ],
  },
  {
    id: "tl-greg-stone",
    fullName: "Greg Stone",
    realName: "Goran Stojanovic",
    managerId: ALEKSA_ID,
    members: ["Greg Stone", "Cody Cooper", "Phill Smith", "Rudy Jones", "Frank Adams", "Lola Adams", "Adam White"],
  },
  {
    id: "tl-hunter-davis",
    fullName: "Hunter Davis",
    realName: "Nemanja Belegic",
    managerId: ALEKSA_ID,
    members: ["Hunter Davis", "Charlie Smith", "James Brown", "Evelin Adams"],
  },
  {
    id: "tl-paul-allen",
    fullName: "Paul Allen",
    realName: "Pavle Zdraljevic",
    managerId: ALEKSA_ID,
    members: [
      "Paul Allen",
      "Kyle Butler",
      "Liam Johnson",
      "Ethan Reed",
      "Winston Stone",
      "Kris Bennett",
      "Stella Collins",
      "Andrew Francis",
      "Nathan Hill",
    ],
  },
  {
    id: "tl-riley-freeman",
    fullName: "Riley Freeman",
    realName: "Mateja Mitrovic",
    managerId: ALEKSA_ID,
    members: [
      "Riley Freeman",
      "Hazel Davis",
      "Alicia Adams",
      "Laura Jones",
      "Jessie Smith",
      "Nancy Jones",
      "Milo Jones",
      "Betty Smith",
      "Sarah Hill",
      "John Brown",
    ],
  },
  {
    id: "tl-diego-alvarez",
    fullName: "Diego Alvarez",
    realName: "Teodor Mitrovic",
    managerId: STACY_ID,
    members: [
      "Diego Alvarez",
      "Gary Reed",
      "Gabriela Louis",
      "Noah Davis",
      "Sam Ford",
      "Justin Weembly",
      "Gigi Baker",
    ],
  },
  {
    id: "tl-peter-cook",
    fullName: "Peter Cook",
    realName: "Nikola Mitic",
    managerId: STACY_ID,
    members: ["Peter Cook", "Ryan Butler", "Logan Fisher", "Michael Reed", "Jerry Miller", "Jason Boyd"],
  },
  {
    id: "tl-zack-barron",
    fullName: "Zack Barron",
    realName: "Aleksa Jeremic",
    managerId: STACY_ID,
    members: [
      "Zack Barron",
      "Sonny Hayes",
      "Freddie White",
      "Nolan Smith",
      "Victor Evans",
      "Larry Davis",
      "Sophia Key",
      "Shawn Michaels",
      "Kevin Smith",
      "Tom Ford",
      "Jenny McQueen",
      "Luca Davis",
      "Levi Taylor",
    ],
  },
] as const;

export const ORG_OFFICES = [
  { id: "office-nis", code: "nis" as const, name: "Niš" },
  { id: "office-belgrade", code: "belgrade" as const, name: "Belgrade" },
] as const;

export type RecruiterOrgAssignment = {
  recruiterId: string;
  teamLeaderId: string;
  teamLeaderName: string;
  managerId: string;
  managerName: string;
  officeId: string;
  officeCode: "nis" | "belgrade";
  officeName: string;
};

function managerName(managerId: string): string {
  return ORG_MANAGERS.find((row) => row.id === managerId)?.fullName ?? "Unassigned";
}

function leaderForStage(stageName: string) {
  return ORG_TEAM_LEADERS.find((leader) => (leader.members as readonly string[]).includes(stageName)) ?? null;
}

export function isLeadershipStage(stageName: string): boolean {
  const name = stageName.trim().toLowerCase();
  if (!name) return false;
  return (
    ORG_TEAM_LEADERS.some((leader) => leader.fullName.toLowerCase() === name) ||
    ORG_MANAGERS.some((manager) => manager.fullName.toLowerCase() === name)
  );
}

function officeForManager(managerId: string) {
  const manager = ORG_MANAGERS.find((row) => row.id === managerId);
  const office = ORG_OFFICES.find((row) => row.id === manager?.officeId);
  if (!manager || !office) {
    throw new Error(`No office for manager ${managerId}`);
  }
  return { manager, office };
}

function buildAssignments(): RecruiterOrgAssignment[] {
  return RECRUITER_ROSTER.map((person) => {
    const leader = leaderForStage(person.stageName);
    if (!leader) {
      throw new Error(`No team leader for ${person.stageName}`);
    }
    const { manager, office } = officeForManager(leader.managerId);
    return {
      recruiterId: recruiterPreviewId(person.stageName),
      teamLeaderId: leader.id,
      teamLeaderName: leader.fullName,
      managerId: manager.id,
      managerName: manager.fullName,
      officeId: office.id,
      officeCode: office.code,
      officeName: office.name,
    };
  });
}

export const RECRUITER_ORG_ASSIGNMENTS = buildAssignments();

const ASSIGNMENT_BY_RECRUITER = new Map(RECRUITER_ORG_ASSIGNMENTS.map((row) => [row.recruiterId, row]));

export function recruiterOrgDisplayMaps() {
  const teamLeaders: Record<string, string> = {};
  const teamLeaderIds: Record<string, string> = {};
  const managers: Record<string, string> = {};
  const offices: Record<string, string> = {};
  const teams: Record<string, string> = {};
  for (const row of RECRUITER_ORG_ASSIGNMENTS) {
    teamLeaders[row.recruiterId] = row.teamLeaderName;
    teamLeaderIds[row.recruiterId] = row.teamLeaderId;
    managers[row.recruiterId] = row.managerName;
    offices[row.recruiterId] = row.officeName;
    teams[row.recruiterId] = row.teamLeaderName;
  }
  return { teamLeaders, teamLeaderIds, managers, offices, teams };
}

type Totals = {
  arrivals: number;
  hired: number;
  paid: number;
  bonuses: number;
  bonusUsd: number;
  count: number;
};

function emptyTotals(): Totals {
  return { arrivals: 0, hired: 0, paid: 0, bonuses: 0, bonusUsd: 0, count: 0 };
}

function addRow(totals: Totals, row: RecruiterPerformanceRow | undefined) {
  if (!row) {
    return;
  }
  totals.arrivals += row.arrivals;
  totals.hired += row.hired;
  totals.paid += row.paid;
  totals.bonuses += row.drugTestFirstLoadBonuses;
  totals.bonusUsd += row.bonusEarnedUsd;
  totals.count += 1;
}

export function buildLocalOrgReport(
  current: RecruiterPerformanceRow[],
  previous: RecruiterPerformanceRow[],
): OrgAnalyticsReport {
  const currentById = new Map(current.map((row) => [row.recruiterId, row]));
  const previousById = new Map(previous.map((row) => [row.recruiterId, row]));

  const teamLeaders: TeamLeaderOrgRow[] = ORG_TEAM_LEADERS.map((leader) => {
    const now = emptyTotals();
    const prior = emptyTotals();
    for (const assignment of RECRUITER_ORG_ASSIGNMENTS) {
      if (assignment.teamLeaderId !== leader.id) {
        continue;
      }
      addRow(now, currentById.get(assignment.recruiterId));
      addRow(prior, previousById.get(assignment.recruiterId));
    }
    return {
      teamLeaderId: leader.id,
      fullName: leader.fullName,
      realName: leader.realName,
      isActive: true,
      managerId: leader.managerId,
      managerName: managerName(leader.managerId),
      recruiterCount: now.count,
      arrivals: now.arrivals,
      hired: now.hired,
      paid: now.paid,
      arrivalsPrevious: prior.arrivals,
      hiredPrevious: prior.hired,
      paidPrevious: prior.paid,
      drugTestFirstLoadBonuses: now.bonuses,
      bonusEarnedUsd: now.bonusUsd,
    };
  });

  const managers: ManagerOrgRow[] = ORG_MANAGERS.map((manager) => {
    const owned = teamLeaders.filter((row) => row.managerId === manager.id);
    return {
      managerId: manager.id,
      fullName: manager.fullName,
      realName: manager.realName,
      isActive: true,
      teamLeaderCount: owned.length,
      recruiterCount: owned.reduce((sum, row) => sum + row.recruiterCount, 0),
      arrivals: owned.reduce((sum, row) => sum + row.arrivals, 0),
      hired: owned.reduce((sum, row) => sum + row.hired, 0),
      paid: owned.reduce((sum, row) => sum + row.paid, 0),
      arrivalsPrevious: owned.reduce((sum, row) => sum + row.arrivalsPrevious, 0),
      hiredPrevious: owned.reduce((sum, row) => sum + row.hiredPrevious, 0),
      paidPrevious: owned.reduce((sum, row) => sum + row.paidPrevious, 0),
      drugTestFirstLoadBonuses: owned.reduce((sum, row) => sum + row.drugTestFirstLoadBonuses, 0),
      bonusEarnedUsd: owned.reduce((sum, row) => sum + row.bonusEarnedUsd, 0),
    };
  });

  const offices: OfficeOrgRow[] = ORG_OFFICES.map((office) => {
    const now = emptyTotals();
    const prior = emptyTotals();
    for (const assignment of RECRUITER_ORG_ASSIGNMENTS) {
      if (assignment.officeId !== office.id) {
        continue;
      }
      addRow(now, currentById.get(assignment.recruiterId));
      addRow(prior, previousById.get(assignment.recruiterId));
    }
    const leaderCount = new Set(
      RECRUITER_ORG_ASSIGNMENTS.filter((row) => row.officeId === office.id).map((row) => row.teamLeaderId),
    ).size;
    return {
      officeId: office.id,
      code: office.code,
      name: office.name,
      recruiterCount: now.count,
      teamLeaderCount: leaderCount,
      managerCount: ORG_MANAGERS.filter((manager) => manager.officeId === office.id).length,
      arrivals: now.arrivals,
      arrivalsPrevious: prior.arrivals,
      hired: now.hired,
      hiredPrevious: prior.hired,
      paid: now.paid,
      paidPrevious: prior.paid,
      drugTestFirstLoadBonuses: now.bonuses,
      bonusEarnedUsd: now.bonusUsd,
    };
  });

  return { managers, teamLeaders, offices };
}

export function assignmentFor(recruiterId: string) {
  return ASSIGNMENT_BY_RECRUITER.get(recruiterId) ?? null;
}
