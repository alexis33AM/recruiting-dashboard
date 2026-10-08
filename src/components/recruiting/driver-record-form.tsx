"use client";

import { useActionState } from "react";

import { createDriverRecordAction, type ActionState } from "@/app/(app)/actions/recruiting";
import { ErrorBanner, Field, FormGrid } from "@/components/recruiting/form-ui";
import { PersonPicker } from "@/components/recruiting/person-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Person, Recruiter } from "@/lib/recruiting/types";

export function DriverRecordForm({
  recruiters,
  initialPerson,
}: {
  recruiters: Recruiter[];
  initialPerson?: Person | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(
    createDriverRecordAction,
    null,
  );
  const activeRecruiters = recruiters.filter((recruiter) => recruiter.is_active);

  return (
    <form action={formAction} className="grid max-w-2xl gap-4">
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      <PersonPicker initialPerson={initialPerson} />
      <Field label="Recruiter" htmlFor="recruiter_id">
        <select
          id="recruiter_id"
          name="recruiter_id"
          required
          className="h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
          defaultValue=""
        >
          <option value="" disabled>
            Select recruiter
          </option>
          {activeRecruiters.map((recruiter) => (
            <option key={recruiter.id} value={recruiter.id}>
              {recruiter.stage_name}
            </option>
          ))}
        </select>
      </Field>
      <FormGrid>
        <Field label="Arrival date" htmlFor="arrived_on" hint="Optional. Independent of Hired.">
          <Input id="arrived_on" name="arrived_on" type="date" />
        </Field>
        <Field label="Hire date" htmlFor="hired_on" hint="Optional. Independent of Arrival. Sets hired_on and creates the initial episode.">
          <Input id="hired_on" name="hired_on" type="date" />
        </Field>
      </FormGrid>
      <Field label="Notes" htmlFor="notes">
        <textarea
          id="notes"
          name="notes"
          rows={3}
          className="w-full rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
        />
      </Field>
      <div>
        <Button type="submit" disabled={pending || activeRecruiters.length === 0}>
          Create statistical record
        </Button>
      </div>
    </form>
  );
}
