import type { Metadata } from "next";
import Link from "next/link";

import { SetupNotice, PrimaryLink } from "@/components/recruiting/setup-notice";
import { DenseTable } from "@/components/recruiting/form-ui";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { getRecruitingService } from "@/lib/recruiting/server";

export const metadata: Metadata = {
  title: "People",
};

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  let error: unknown;
  let people: Awaited<ReturnType<Awaited<ReturnType<typeof getRecruitingService>>["listPeople"]>> = [];
  try {
    const service = await getRecruitingService();
    people = q?.trim() ? await service.searchPeople(q) : await service.listPeople();
  } catch (caught) {
    error = caught;
  }

  return (
    <>
      <PageHeader
        title="People"
        description="Identity records. Phone is optional and never unique. Matching never auto-merges."
        actions={<PrimaryLink href="/people/new">New person</PrimaryLink>}
      />
      <SetupNotice error={error} />
      <form className="mb-4 flex max-w-lg gap-2" action="/people">
        <Input name="q" defaultValue={q ?? ""} placeholder="Search name or phone" />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      {people.length === 0 ? (
        <EmptyState
          title="No people"
          description="Create a person before opening a statistical driver record. If a similar name or phone already exists, you will be asked to choose explicitly."
        />
      ) : (
        <DenseTable>
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Phone</th>
            </tr>
          </thead>
          <tbody>
            {people.map((person) => (
              <tr key={person.id} className="border-b last:border-0">
                <td className="px-3 py-2">
                  <Link className="hover:underline" href={`/people/${person.id}`}>
                    {person.first_name} {person.last_name}
                  </Link>
                </td>
                <td className="px-3 py-2 text-muted-foreground">{person.phone ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </DenseTable>
      )}
    </>
  );
}
