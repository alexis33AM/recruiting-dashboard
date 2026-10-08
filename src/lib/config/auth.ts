/**
 * Role/capability map. Recruiting operations enforce manage_recruiters and
 * manage_settings for admins. Members manage drivers.
 */
export const APP_ROLES = ["admin", "member"] as const;

export type AppRole = (typeof APP_ROLES)[number];

export const CAPABILITIES = [
  "view_dashboard",
  "view_recruiters",
  "view_drivers",
  "manage_drivers",
  "manage_recruiters",
  "manage_settings",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

export const ROLE_CAPABILITIES: Record<AppRole, readonly Capability[]> = {
  admin: [
    "view_dashboard",
    "view_recruiters",
    "view_drivers",
    "manage_drivers",
    "manage_recruiters",
    "manage_settings",
  ],
  member: [
    "view_dashboard",
    "view_recruiters",
    "view_drivers",
    "manage_drivers",
  ],
};

export function roleHasCapability(role: AppRole, capability: Capability): boolean {
  return ROLE_CAPABILITIES[role].includes(capability);
}
