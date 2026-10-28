import { recruiterPreviewId } from "@/lib/analytics/roster-preview";
import { createMemoryRecruitingAccess } from "@/lib/recruiting/memory-access";
import { RECRUITER_ROSTER } from "@/lib/recruiting/roster";

type LocalRecruitingAccess = ReturnType<typeof createMemoryRecruitingAccess>;

const globalStore = globalThis as typeof globalThis & {
  __recruitingAccess?: LocalRecruitingAccess;
};

function seedRoster(access: LocalRecruitingAccess) {
  if (access.recruiters.length > 0) {
    return;
  }
  const now = new Date().toISOString();
  for (const person of RECRUITER_ROSTER) {
    access.recruiters.push({
      id: recruiterPreviewId(person.stageName),
      stage_name: person.stageName,
      real_name: person.realName,
      email: null,
      is_active: true,
      created_at: now,
      updated_at: now,
    });
  }
}

export function resetLocalRecruitingAccessForTests() {
  delete globalStore.__recruitingAccess;
}

export function getLocalRecruitingAccess() {
  if (!globalStore.__recruitingAccess) {
    globalStore.__recruitingAccess = createMemoryRecruitingAccess({ authorized: true, role: "admin" });
    seedRoster(globalStore.__recruitingAccess);
  }
  return globalStore.__recruitingAccess;
}
