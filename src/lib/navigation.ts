export type NavItem = {
  href: string;
  label: string;
  description: string;
};

export const NAV_ITEMS: readonly NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    description: "Recruiter performance overview",
  },
  {
    href: "/people",
    label: "People",
    description: "Person identity records",
  },
  {
    href: "/recruiters",
    label: "Recruiters",
    description: "Recruiter directory",
  },
  {
    href: "/drivers",
    label: "Drivers",
    description: "Statistical driver records",
  },
  {
    href: "/reports",
    label: "Reports",
    description: "Period reporting workspace",
  },
  {
    href: "/settings",
    label: "Settings",
    description: "Organization and application configuration",
  },
] as const;

export function getNavItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}
