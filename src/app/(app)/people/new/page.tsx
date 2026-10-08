import type { Metadata } from "next";

import { PersonForm } from "@/components/recruiting/person-form";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = {
  title: "New person",
};

export default function NewPersonPage() {
  return (
    <>
      <PageHeader
        title="New person"
        description="If possible matches exist, they are shown as suggestions. You must select an existing person or confirm creating a new one."
      />
      <PersonForm />
    </>
  );
}
