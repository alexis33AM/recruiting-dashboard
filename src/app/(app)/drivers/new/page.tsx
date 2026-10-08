import type { Metadata } from "next";

import { DriverRecordForm } from "@/components/recruiting/driver-record-form";
import { SetupNotice } from "@/components/recruiting/setup-notice";
import { PageHeader } from "@/components/shared/page-header";
import { getRecruitingService } from "@/lib/recruiting/server";

export const metadata: Metadata = {
  title: "New driver record",
};

export default async function NewDriverRecordPage({
  searchParams,
}: {
  searchParams: Promise<{ person_id?: string }>;
}) {
  const { person_id: personId } = await searchParams;
  let error: unknown;
  let recruiters: Awaited<ReturnType<Awaited<ReturnType<typeof getRecruitingService>>["listRecruiters"]>> = [];
  let person: Awaited<ReturnType<Awaited<ReturnType<typeof getRecruitingService>>["getPerson"]>> | null = null;
  try {
    const service = await getRecruitingService();
    recruiters = await service.listRecruiters();
    if (personId) {
      person = await service.getPerson(personId);
    }
  } catch (caught) {
    error = caught;
  }

  return (
    <>
      <PageHeader
        title="New statistical driver record"
        description="Select an existing person. Arrival and Hired may each be blank. Phone matches are never applied automatically."
      />
      <SetupNotice error={error} />
      <DriverRecordForm recruiters={recruiters} initialPerson={person} />
    </>
  );
}
