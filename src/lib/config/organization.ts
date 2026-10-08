/**
 * Organization-level settings that affect calendar math.
 * Timezone is intentionally unset until the business confirms it.
 */
export const ORGANIZATION_TIMEZONE_STATUS = "tbd" as const;

export function getOrganizationTimezone(): string | null {
  const value = process.env.NEXT_PUBLIC_ORG_TIMEZONE?.trim();
  return value && value.length > 0 ? value : null;
}

export function isOrganizationTimezoneConfigured(): boolean {
  return getOrganizationTimezone() !== null;
}
