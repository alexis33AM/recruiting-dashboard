import { createLocalAnalyticsAccess } from "@/lib/analytics/local-access";
import { createAnalyticsService } from "@/lib/analytics/service";

export async function getAnalyticsService() {
  return createAnalyticsService(createLocalAnalyticsAccess());
}
