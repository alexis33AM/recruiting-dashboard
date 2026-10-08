import { getLocalRecruitingAccess } from "@/lib/recruiting/local-store";
import { createRecruitingService } from "@/lib/recruiting/operations";

export async function getRecruitingService() {
  return createRecruitingService(getLocalRecruitingAccess());
}
