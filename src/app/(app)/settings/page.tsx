import type { Metadata } from "next";
import { connection } from "next/server";

import { SlackAdminPanel } from "@/components/recruiting/slack-admin-panel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/shared/page-header";
import { isOrganizationTimezoneConfigured, getOrganizationTimezone } from "@/lib/config/organization";
import { paidPolicy } from "@/lib/metrics/paid-policy";
import { readSlackAdminSnapshot } from "@/lib/slack/admin";
import { hydrateSharedState } from "@/lib/slack/shared-store";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  await connection();
  await hydrateSharedState();
  const timezoneConfigured = isOrganizationTimezoneConfigured();
  const timezone = getOrganizationTimezone();
  const slack = await readSlackAdminSnapshot();

  return (
    <>
      <PageHeader
        title="Settings"
        description="Organization configuration. Values are local to this app, not a database."
      />
      <div className="grid gap-3 lg:grid-cols-2">
        <Card className="shadow-none">
          <CardHeader className="border-b">
            <CardTitle>Organization</CardTitle>
            <CardDescription>
              Timezone is required for calendar periods and must be confirmed before period math ships.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-muted-foreground">Timezone</span>
              <span className="font-mono text-xs">
                {timezoneConfigured ? timezone : "TBD — not configured"}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-muted-foreground">Data</span>
              <span className="font-mono text-xs">Local in-memory roster</span>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardHeader className="border-b">
            <CardTitle>Paid policy</CardTitle>
            <CardDescription>
              Isolated configuration. Changing these constants should be enough to adjust the 30-day rule later.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4 text-sm">
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-muted-foreground">Eligibility</span>
              <span className="font-mono text-xs">
                {paidPolicy.eligibilityDays} {paidPolicy.dayCount} days after hire
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-4">
              <span className="text-muted-foreground">Ended on eligibility day</span>
              <span className="max-w-[55%] text-right font-mono text-xs">
                {paidPolicy.employmentEndOnEligibilityDay}
              </span>
            </div>
            <p className="text-xs leading-5 text-muted-foreground">
              Terminal-before-Hired is not encoded. A hired date may exist without a terminal date until that rule is confirmed.
            </p>
          </CardContent>
        </Card>
      </div>
      <div className="mt-3">
        <SlackAdminPanel snapshot={slack} />
      </div>
    </>
  );
}
