"use client";

import { useActionState, useState, useTransition } from "react";

import {
  endEmploymentAction,
  hireDriverRecordAction,
  previewReturnAction,
  recordReturnAction,
  type ActionState,
} from "@/app/(app)/actions/recruiting";
import { ErrorBanner, Field, FormGrid } from "@/components/recruiting/form-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Recruiter, ReturnPreview } from "@/lib/recruiting/types";

export function HireForm({ recordId, disabled }: { recordId: string; disabled: boolean }) {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(
    hireDriverRecordAction,
    null,
  );
  if (disabled) {
    return (
      <p className="text-sm text-muted-foreground">
        Hire date is set and immutable. The initial employment episode was created by the database.
      </p>
    );
  }
  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="record_id" value={recordId} />
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      <Field label="Hire date" htmlFor="hired_on">
        <Input id="hired_on" name="hired_on" type="date" required />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          Record hire
        </Button>
      </div>
    </form>
  );
}

export function EndEmploymentForm({ recordId, disabled }: { recordId: string; disabled: boolean }) {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(
    endEmploymentAction,
    null,
  );
  if (disabled) {
    return <p className="text-sm text-muted-foreground">No open employment episode to end.</p>;
  }
  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="record_id" value={recordId} />
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      <Field label="Employment end date" htmlFor="ended_on">
        <Input id="ended_on" name="ended_on" type="date" required />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          End employment
        </Button>
      </div>
    </form>
  );
}

export function ReturnForm({
  personId,
  recruiters,
}: {
  personId: string;
  recruiters: Recruiter[];
}) {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(
    recordReturnAction,
    null,
  );
  const [preview, setPreview] = useState<ReturnPreview | null>(null);
  const [previewError, setPreviewError] = useState<string | undefined>();
  const [previewing, startPreview] = useTransition();
  const activeRecruiters = recruiters.filter((recruiter) => recruiter.is_active);

  function onReturnDateBlur(value: string) {
    if (!value) {
      setPreview(null);
      return;
    }
    startPreview(async () => {
      const result = await previewReturnAction(personId, value);
      if (!result.ok) {
        setPreview(null);
        setPreviewError(result.message);
        return;
      }
      setPreviewError(undefined);
      setPreview(result.preview);
    });
  }

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="person_id" value={personId} />
      <ErrorBanner message={previewError ?? (state?.ok === false ? state.message : undefined)} />
      <Field
        label="Return date"
        htmlFor="return_date"
        hint="Routing uses the Person's most recent ended episode. <=10 days stays on that record. >10 days creates a new statistical record."
      >
        <Input
          id="return_date"
          name="return_date"
          type="date"
          required
          onBlur={(event) => onReturnDateBlur(event.target.value)}
        />
      </Field>
      {preview ? (
        <p className="text-sm text-muted-foreground">
          {preview.routing === "same_record"
            ? `Gap ${preview.gapDays} day(s): same statistical record, no new Arrival, same recruiter.`
            : `Gap ${preview.gapDays} day(s): new statistical record required. Choose Arrival and recruiter.`}
        </p>
      ) : null}
      {preview?.routing === "new_record" ? (
        <FormGrid>
          <Field label="New Arrival date" htmlFor="arrived_on">
            <Input id="arrived_on" name="arrived_on" type="date" required />
          </Field>
          <Field label="Recruiter for new record" htmlFor="recruiter_id">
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
        </FormGrid>
      ) : null}
      <div>
        <Button type="submit" disabled={pending || previewing}>
          Record return
        </Button>
      </div>
    </form>
  );
}
