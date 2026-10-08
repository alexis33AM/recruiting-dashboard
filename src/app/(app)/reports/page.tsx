import type { Metadata } from "next";

import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "Reports",
};

export default function ReportsPage() {
  return (
    <>
      <PageHeader
        title="Reports"
        description="Period-over-period reporting will use the same metric definitions as the dashboard."
      />
      <EmptyState
        title="Reports not enabled"
        description="Volume, conversion, and ranking reports are deferred until analytics is implemented. This page is a placeholder route only."
      />
    </>
  );
}
