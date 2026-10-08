import { UNASSIGNED_ORG_LABEL } from "@/lib/recruiting/roster";
import type { StandingRow } from "@/lib/analytics/standings";

export type StandingsViewRow = StandingRow & {
  team: string;
  teamLeader: string;
  teamLeaderId: string | null;
  manager: string;
  office: string;
  preview?: boolean;
};

export function initialsFromName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? parts[0]?.[1] ?? "";
  return `${first}${second}`.toUpperCase();
}

export function withDisplayNames(
  rows: StandingRow[],
  extras: {
    stageNames?: Record<string, string>;
    teams?: Record<string, string>;
    teamLeaders?: Record<string, string>;
    teamLeaderIds?: Record<string, string>;
    managers?: Record<string, string>;
    offices?: Record<string, string>;
    preview?: boolean;
  } = {},
): StandingsViewRow[] {
  return rows.map((row) => ({
    ...row,
    stageName: extras.stageNames?.[row.recruiterId] ?? row.stageName,
    team: extras.teams?.[row.recruiterId] ?? "—",
    teamLeader: extras.teamLeaders?.[row.recruiterId] ?? UNASSIGNED_ORG_LABEL,
    teamLeaderId: extras.teamLeaderIds?.[row.recruiterId] ?? null,
    manager: extras.managers?.[row.recruiterId] ?? UNASSIGNED_ORG_LABEL,
    office: extras.offices?.[row.recruiterId] ?? UNASSIGNED_ORG_LABEL,
    preview: extras.preview ?? false,
  }));
}

const AVATAR_TONES = [
  "bg-sky-500",
  "bg-violet-500",
  "bg-fuchsia-500",
  "bg-indigo-400",
  "bg-cyan-500",
  "bg-blue-500",
  "bg-purple-400",
  "bg-teal-500",
];

export function avatarTone(index: number): string {
  return AVATAR_TONES[index % AVATAR_TONES.length] ?? "bg-violet-500";
}
