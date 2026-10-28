import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { SetupNotice, PrimaryLink } from "@/components/recruiting/setup-notice";
import { DenseTable } from "@/components/recruiting/form-ui";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { getRecruitingService } from "@/lib/recruiting/server";
import { hydrateSharedState } from "@/lib/slack/shared-store";

export const metadata: Metadata = {
  title: "Drivers",
};

export default async function DriversPage() {
  await connection();
  await hydrateSharedState();
  let error: unknown;
  let records: Awaited<ReturnType<Awaited<ReturnType<typeof getRecruitingService>>["listDriverRecords"]>> = [];
  try {
    const service = await getRecruitingService();
    records = await service.listDriverRecords();
  } catch (caught) {
    error = caught;
  }

  return (
    <>
      <PageHeader
        title="Statistical driver records"
        description="Arrival and Hired are independent. Paid and Active are derived. Employment history is changed through hire, end, and return operations."
        actions={<PrimaryLink href="/drivers/new">New record</PrimaryLink>}
      />
      <SetupNotice error={error} />
      {records.length === 0 ? (
        <EmptyState
          title="No driver records"
          description="Link an existing person and recruiter. Do not auto-match on phone. CSV import is still out of scope."
        />
      ) : (
        <DenseTable>
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Person</th>
              <th className="px-3 py-2 font-medium">Recruiter</th>
              <th className="px-3 py-2 font-medium">Arrived</th>
              <th className="px-3 py-2 font-medium">Hired</th>
              <th className="px-3 py-2 font-medium">Paid on</th>
              <th className="px-3 py-2 font-medium">Status</th>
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
                <td className="px-3 py-2">{record.recruiter.stage_name}</td>
                <td className="px-3 py-2">{record.arrived_on ?? "—"}</td>
                <td className="px-3 py-2">{record.hired_on ?? "—"}</td>
                <td className="px-3 py-2">{record.paid_on ?? "—"}</td>
                <td className="px-3 py-2">
                  <Badge variant={record.isActive ? "secondary" : "outline"}>
                    {record.isActive ? "Active" : "Inactive"}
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
