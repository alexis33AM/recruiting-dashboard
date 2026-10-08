import type { Metadata } from "next";

import { RecruiterForm } from "@/components/recruiting/recruiter-form";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "New recruiter",
};

export default function NewRecruiterPage() {
  return (
    <>
      <PageHeader title="New recruiter" description="Used when creating statistical driver records." />
      <RecruiterForm />
    </>
  );
}
