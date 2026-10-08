import type { Metadata } from "next";

import { PersonForm } from "@/components/recruiting/person-form";
import { SetupNotice } from "@/components/recruiting/setup-notice";
import { PageHeader } from "@/components/shared/page-header";
import { captureLoadError } from "@/lib/recruiting/load";
import { getRecruitingService } from "@/lib/recruiting/server";
import type { Person } from "@/lib/recruiting/types";

export const metadata: Metadata = {
  title: "Edit person",
};

export default async function EditPersonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let error: unknown;
  let person: Person | null = null;
  try {
    const service = await getRecruitingService();
    person = await service.getPerson(id);
  } catch (caught) {
    error = captureLoadError(caught);
  }

  if (!person) {
    return (
      <>
        <PageHeader title="Edit person" description="Could not load this person." />
        <SetupNotice error={error} />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Edit person" description="Identity fields only. People are never auto-merged." />
      <PersonForm person={person} />
    </>
  );
}
