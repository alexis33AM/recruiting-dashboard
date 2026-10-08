import type { Metadata } from "next";
import Link from "next/link";

import { SetupNotice, PrimaryLink } from "@/components/recruiting/setup-notice";
import { DenseTable } from "@/components/recruiting/form-ui";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { getRecruitingService } from "@/lib/recruiting/server";

export const metadata: Metadata = {
  title: "Recruiters",
};

export default async function RecruitersPage() {
  let error: unknown;
  let recruiters: Awaited<ReturnType<Awaited<ReturnType<typeof getRecruitingService>>["listRecruiters"]>> = [];
  try {
    const service = await getRecruitingService();
    recruiters = await service.listRecruiters();
  } catch (caught) {
    error = caught;
  }

  return (
    <>
      <PageHeader
        title="Recruiters"
        description="Directory for attribution on statistical driver records. Do not delete recruiters with history."
        actions={<PrimaryLink href="/recruiters/new">New recruiter</PrimaryLink>}
      />
      <SetupNotice error={error} />
      {recruiters.length === 0 ? (
        <EmptyState
          title="No recruiters yet"
          description="Create a recruiter before opening a statistical driver record. Deactivate instead of deleting so history stays attributed."
        />
      ) : (
        <DenseTable>
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Stage name</th>
              <th className="px-3 py-2 font-medium">Real name</th>
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {recruiters.map((recruiter) => (
              <tr key={recruiter.id} className="border-b last:border-0">
                <td className="px-3 py-2">
                  <Link className="hover:underline" href={`/recruiters/${recruiter.id}`}>
                    {recruiter.stage_name}
                  </Link>
                </td>
                <td className="px-3 py-2 text-muted-foreground">{recruiter.real_name}</td>
                <td className="px-3 py-2 text-muted-foreground">{recruiter.email ?? "—"}</td>
                <td className="px-3 py-2">
                  <Badge variant={recruiter.is_active ? "secondary" : "outline"}>
                    {recruiter.is_active ? "Active" : "Inactive"}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </DenseTable>
      )}
    </>
  );
}
