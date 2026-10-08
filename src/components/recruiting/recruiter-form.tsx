"use client";

import { useActionState } from "react";

import { createRecruiterAction, updateRecruiterAction, type ActionState } from "@/app/(app)/actions/recruiting";
import { ErrorBanner, Field, FormGrid } from "@/components/recruiting/form-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Recruiter } from "@/lib/recruiting/types";

export function RecruiterForm({ recruiter }: { recruiter?: Recruiter }) {
  const action = recruiter ? updateRecruiterAction : createRecruiterAction;
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(action, null);

  return (
    <form action={formAction} className="grid max-w-xl gap-4">
      {recruiter ? <input type="hidden" name="id" value={recruiter.id} /> : null}
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      <FormGrid>
        <Field label="Stage name" htmlFor="stage_name">
          <Input id="stage_name" name="stage_name" required defaultValue={recruiter?.stage_name ?? ""} />
        </Field>
        <Field label="Real name" htmlFor="real_name">
          <Input id="real_name" name="real_name" required defaultValue={recruiter?.real_name ?? ""} />
        </Field>
        <Field label="Email" htmlFor="email" hint="Optional.">
          <Input id="email" name="email" type="email" defaultValue={recruiter?.email ?? ""} />
        </Field>
      </FormGrid>
      {recruiter ? (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="is_active" defaultChecked={recruiter.is_active} />
          Active (selectable for new statistical records)
        </label>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Recruiters are not deleted. Historical driver records keep their recruiter even after deactivation.
      </p>
      <div>
        <Button type="submit" disabled={pending}>
          {recruiter ? "Save recruiter" : "Create recruiter"}
        </Button>
      </div>
    </form>
  );
}
