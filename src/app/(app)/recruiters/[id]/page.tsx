import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { SetupNotice, TextLink } from "@/components/recruiting/setup-notice";
import { DenseTable } from "@/components/recruiting/form-ui";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { captureLoadError } from "@/lib/recruiting/load";
import { getRecruitingService } from "@/lib/recruiting/server";
import { getSlackRepository } from "@/lib/slack/repository";
import { hydrateSharedState } from "@/lib/slack/shared-store";
import type { DriverRecordListItem, Recruiter } from "@/lib/recruiting/types";

export const metadata: Metadata = {
  title: "Recruiter",
};

export default async function RecruiterDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await connection();
  await hydrateSharedState();
  let error: unknown;
  let recruiter: Recruiter | null = null;
  let records: DriverRecordListItem[] = [];
  try {
    const service = await getRecruitingService();
    recruiter = await service.getRecruiter(id);
    records = (await service.listDriverRecords()).filter((record) => record.recruiter_id === id);
  } catch (caught) {
    error = captureLoadError(caught);
  }

  const slackIds = getSlackRepository()
    .listIdentities()
    .filter((identity) => identity.recruiterId === id && identity.disposition === "recruiter")
    .map((identity) => identity.slackUserId);

  if (!recruiter) {
    return (
      <>
        <PageHeader title="Recruiter" description="Could not load this recruiter." />
        <SetupNotice error={error} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={recruiter.stage_name}
        description={recruiter.real_name}
        actions={<TextLink href={`/recruiters/${recruiter.id}/edit`}>Edit</TextLink>}
      />
      <dl className="mb-6 grid max-w-lg gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Email</dt>
          <dd>{recruiter.email ?? "—"}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Slack user IDs</dt>
          <dd className="text-right font-mono text-xs">{slackIds.length > 0 ? slackIds.join(", ") : "—"}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Status</dt>
          <dd>
            <Badge variant={recruiter.is_active ? "secondary" : "outline"}>
              {recruiter.is_active ? "Active" : "Inactive"}
            </Badge>
          </dd>
        </div>
      </dl>
      <h2 className="mb-2 text-sm font-medium">Attributed records</h2>
      {records.length === 0 ? (
        <p className="text-sm text-muted-foreground">No statistical records attributed yet.</p>
      ) : (
        <DenseTable>
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Person</th>
              <th className="px-3 py-2 font-medium">Hired</th>
              <th className="px-3 py-2 font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id} className="border-b last:border-0">
                <td className="px-3 py-2">
                  <Link className="hover:underline" href={`/drivers/${record.id}`}>
                    {record.person.first_name} {record.person.last_name}
                  </Link>
                </td>
                <td className="px-3 py-2">{record.hired_on ?? "—"}</td>
                <td className="px-3 py-2">{record.isActive ? "Yes" : "No"}</td>
              </tr>
            ))}
          </tbody>
        </DenseTable>
      )}
    </>
  );
}
