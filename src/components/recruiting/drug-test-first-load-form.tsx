"use client";

import { useActionState } from "react";

import { recordDrugTestFirstLoadAction, type ActionState } from "@/app/(app)/actions/recruiting";
import { ErrorBanner, Field } from "@/components/recruiting/form-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DRUG_TEST_FIRST_LOAD_BONUS_USD } from "@/lib/recruiting/bonus";
import type { DrugTestFirstLoadBonus, Recruiter } from "@/lib/recruiting/types";

export function DrugTestFirstLoadPanel({
  recordId,
  recruiter,
  bonus,
}: {
  recordId: string;
  recruiter: Recruiter;
  bonus: DrugTestFirstLoadBonus | null;
}) {
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(
    recordDrugTestFirstLoadAction,
    null,
  );

  if (bonus) {
    return (
      <dl className="grid gap-2 text-sm">
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Status</dt>
          <dd>Completed</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Recruiter</dt>
          <dd>{recruiter.stage_name}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Bonus</dt>
          <dd>${bonus.amount_usd.toFixed(0)}</dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt className="text-muted-foreground">Recorded on</dt>
          <dd>{bonus.occurred_on}</dd>
        </div>
      </dl>
    );
  }

  return (
    <form action={formAction} className="grid gap-3">
      <input type="hidden" name="record_id" value={recordId} />
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      <p className="text-xs text-muted-foreground">
        Qualifying Drug Test + First Load. Awards ${DRUG_TEST_FIRST_LOAD_BONUS_USD} to{" "}
        {recruiter.stage_name}. Separate from Hired and Paid. One bonus per statistical record.
      </p>
      <Field label="Milestone date" htmlFor="occurred_on">
        <Input id="occurred_on" name="occurred_on" type="date" required />
      </Field>
      <div>
        <Button type="submit" disabled={pending}>
          Record Drug Test + First Load
        </Button>
      </div>
    </form>
  );
}
