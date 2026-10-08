import type { Metadata } from "next";
import Link from "next/link";

import { SetupNotice, PrimaryLink, TextLink } from "@/components/recruiting/setup-notice";
import { DenseTable } from "@/components/recruiting/form-ui";
import { PageHeader } from "@/components/shared/page-header";
import { getRecruitingService } from "@/lib/recruiting/server";
import { captureLoadError } from "@/lib/recruiting/load";
import type { DriverRecordListItem, Person } from "@/lib/recruiting/types";

export const metadata: Metadata = {
  title: "Person",
};

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let error: unknown;
  let person: Person | null = null;
  let records: DriverRecordListItem[] = [];
  try {
    const service = await getRecruitingService();
    person = await service.getPerson(id);
    records = (await service.listDriverRecords()).filter((record) => record.person_id === id);
  } catch (caught) {
    error = captureLoadError(caught);
  }

  if (!person) {
    return (
      <>
        <PageHeader title="Person" description="Could not load this person." />
        <SetupNotice error={error} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={`${person.first_name} ${person.last_name}`}
        description="Person identity. Statistical driver records are linked manually."
        actions={
          <>
            <TextLink href={`/people/${person.id}/edit`}>Edit</TextLink>
            <PrimaryLink href={`/drivers/new?person_id=${person.id}`}>New driver record</PrimaryLink>
          </>
        }
      />
      <dl className="mb-6 grid max-w-lg gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Phone</dt>
          <dd>{person.phone ?? "—"}</dd>
        </div>
      </dl>
      <h2 className="mb-2 text-sm font-medium">Statistical records</h2>
      {records.length === 0 ? (
        <p className="text-sm text-muted-foreground">No statistical driver records linked yet.</p>
      ) : (
        <DenseTable>
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Status</th>
              <th className="px-3 py-2 font-medium">Recruiter</th>
              <th className="px-3 py-2 font-medium">Arrived</th>
              <th className="px-3 py-2 font-medium">Hired</th>
              <th className="px-3 py-2 font-medium">Paid on</th>
            </tr>
          </thead>
          <tbody>
            {records.map((record) => (
              <tr key={record.id} className="border-b last:border-0">
                <td className="px-3 py-2">
                  <Link className="hover:underline" href={`/drivers/${record.id}`}>
                    {record.isActive ? "Active" : "Inactive"}
                  </Link>
                </td>
                <td className="px-3 py-2">{record.recruiter.stage_name}</td>
                <td className="px-3 py-2">{record.arrived_on ?? "—"}</td>
                <td className="px-3 py-2">{record.hired_on ?? "—"}</td>
                <td className="px-3 py-2">{record.paid_on ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </DenseTable>
      )}
    </>
  );
}
