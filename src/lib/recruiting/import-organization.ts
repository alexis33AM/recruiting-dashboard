import { flattenHierarchy, type Hierarchy, type HierarchyOffice } from "@/lib/recruiting/hierarchy";

export type OrganizationParse = {
  hierarchy: Hierarchy | null;
  offices: number;
  managers: number;
  teamLeaders: number;
  recruiters: number;
  errors: string[];
  warnings: string[];
};

export function parseOrganization(text: string): OrganizationParse {
  const errors: string[] = [];
  const warnings: string[] = [];
  const offices: HierarchyOffice[] = [];
  let office: HierarchyOffice | null = null;
  let manager: HierarchyOffice["managers"][number] | null = null;
  let team: HierarchyOffice["managers"][number]["teams"][number] | null = null;

  const lines = text.split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      continue;
    }
    const officeName = officeFromLine(line);
    if (officeName) {
      office = offices.find((row) => row.code === officeName.code) ?? null;
      if (!office) {
        office = { code: officeName.code, name: officeName.name, managers: [] };
        offices.push(office);
      }
      manager = null;
      team = null;
      continue;
    }
    const managerName = labeled(line, "manager");
    if (managerName) {
      if (!office) {
        errors.push(`Manager ${managerName} is not under an office.`);
        continue;
      }
      manager = { stageName: managerName, realName: "", teams: [] };
      office.managers.push(manager);
      team = null;
      continue;
    }
    const teamName = labeled(line, "team leader");
    if (teamName) {
      if (!manager) {
        errors.push(`Team leader ${teamName} is not under a manager.`);
        continue;
      }
      team = { stageName: teamName, realName: "", recruiters: [] };
      manager.teams.push(team);
      continue;
    }
    const recruiter = line.replace(/^[-*•]\s*/, "");
    if (!team) {
      errors.push(`Recruiter ${recruiter} is not under a team leader.`);
      continue;
    }
    team.recruiters.push(recruiter);
  }

  if (offices.length === 0) {
    errors.push("No offices found. Start a block with Niš or Belgrade.");
  }
  const codes = new Set(offices.map((row) => row.code));
  if (offices.length > 0 && (codes.size !== 2 || !codes.has("nis") || !codes.has("belgrade"))) {
    errors.push("The organization needs exactly two offices: Niš and Belgrade.");
  }

  const hierarchy = errors.length === 0 ? { offices } : null;
  const flat = hierarchy ? flattenHierarchy(hierarchy) : null;
  if (flat) {
    const recruiterNames = flat.recruiters.map((row) => row.stageName);
    const seen = new Set<string>();
    for (const name of recruiterNames) {
      if (seen.has(name)) {
        warnings.push(`Duplicate recruiter name: ${name}. They were not merged.`);
      }
      seen.add(name);
    }
    const leaderNames = new Set(flat.teamLeaders.map((row) => row.fullName));
    for (const name of recruiterNames) {
      if (leaderNames.has(name)) {
        warnings.push(`${name} is both a team leader and a recruiter. Confirm they are different people.`);
      }
    }
    for (const leader of flat.teamLeaders) {
      if (leader.members.length === 0) {
        warnings.push(`${leader.fullName} has no recruiters.`);
      }
    }
  }

  return {
    hierarchy,
    offices: flat?.offices.length ?? offices.length,
    managers: flat?.managers.length ?? 0,
    teamLeaders: flat?.teamLeaders.length ?? 0,
    recruiters: flat?.recruiters.length ?? 0,
    errors,
    warnings,
  };
}

function labeled(line: string, label: string): string | null {
  const match = line.match(new RegExp(`^${label}\\s*:\\s*(.+)$`, "i"));
  return match?.[1]?.trim() || null;
}

function officeFromLine(line: string): { code: "nis" | "belgrade"; name: string } | null {
  const value = line.replace(/:$/, "").trim().toLowerCase();
  if (value === "nis" || value === "niš") {
    return { code: "nis", name: "Niš" };
  }
  if (value === "belgrade") {
    return { code: "belgrade", name: "Belgrade" };
  }
  return null;
}
