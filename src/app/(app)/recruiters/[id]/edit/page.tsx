import type { Metadata } from "next";

import { RecruiterForm } from "@/components/recruiting/recruiter-form";
import { SetupNotice } from "@/components/recruiting/setup-notice";
import { PageHeader } from "@/components/shared/page-header";
import { captureLoadError } from "@/lib/recruiting/load";
import { getRecruitingService } from "@/lib/recruiting/server";
import type { Recruiter } from "@/lib/recruiting/types";

export const metadata: Metadata = {
  title: "Edit recruiter",
};

export default async function EditRecruiterPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let error: unknown;
  let recruiter: Recruiter | null = null;
  try {
    const service = await getRecruitingService();
    recruiter = await service.getRecruiter(id);
  } catch (caught) {
    error = captureLoadError(caught);
  }

  if (!recruiter) {
    return (
      <>
        <PageHeader title="Edit recruiter" description="Could not load this recruiter." />
        <SetupNotice error={error} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Edit recruiter"
        description="Deactivate instead of deleting so historical statistical records keep this attribution."
      />
      <RecruiterForm recruiter={recruiter} />
    </>
  );
}
