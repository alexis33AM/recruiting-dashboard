"use server";

import { revalidatePath } from "next/cache";

import { parseOrganization } from "@/lib/recruiting/import-organization";
import { writeStoredHierarchy } from "@/lib/recruiting/organization-store";
import { assertIpAllowed } from "@/lib/security/request-access";

export async function importOrganizationAction(text: string) {
  await assertIpAllowed("importOrganization");
  const parsed = parseOrganization(text);
  if (!parsed.hierarchy || parsed.errors.length > 0) {
    return {
      ok: false as const,
      errors: parsed.errors,
      warnings: parsed.warnings,
      offices: parsed.offices,
      managers: parsed.managers,
      teamLeaders: parsed.teamLeaders,
      recruiters: parsed.recruiters,
    };
  }
  writeStoredHierarchy(parsed.hierarchy);
  revalidatePath("/dashboard");
  revalidatePath("/settings");
  return {
    ok: true as const,
    errors: [] as string[],
    warnings: parsed.warnings,
    offices: parsed.offices,
    managers: parsed.managers,
    teamLeaders: parsed.teamLeaders,
    recruiters: parsed.recruiters,
  };
}
