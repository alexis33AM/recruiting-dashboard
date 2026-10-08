"use client";

import Link from "next/link";
import { useActionState, useMemo } from "react";

import { createPersonAction, updatePersonAction, type ActionState } from "@/app/(app)/actions/recruiting";
import { ErrorBanner, Field, FormGrid } from "@/components/recruiting/form-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Person } from "@/lib/recruiting/types";

export function PersonForm({
  person,
  initialMatches = [],
}: {
  person?: Person;
  initialMatches?: Person[];
}) {
  const action = person ? updatePersonAction : createPersonAction;
  const [state, formAction, pending] = useActionState<ActionState | null, FormData>(action, null);
  const matches = state?.matches ?? initialMatches;

  const matchNote = useMemo(() => {
    if (state?.code !== "possible_matches") {
      return null;
    }
    return state.message;
  }, [state]);

  return (
    <form action={formAction} className="grid max-w-xl gap-4">
      {person ? <input type="hidden" name="id" value={person.id} /> : null}
      <ErrorBanner message={matchNote ?? (state?.ok === false ? state.message : undefined)} />
      <FormGrid>
        <Field label="First name" htmlFor="first_name">
          <Input id="first_name" name="first_name" required defaultValue={person?.first_name ?? ""} />
        </Field>
        <Field label="Last name" htmlFor="last_name">
          <Input id="last_name" name="last_name" required defaultValue={person?.last_name ?? ""} />
        </Field>
      </FormGrid>
      <Field label="Phone" htmlFor="phone" hint="Optional and not unique. Matching phones are suggestions only.">
        <Input id="phone" name="phone" defaultValue={person?.phone ?? ""} />
      </Field>
      {matches.length > 0 ? (
        <div className="grid gap-2 rounded-md border border-border p-3">
          <p className="text-sm font-medium">Possible existing people</p>
          <p className="text-xs text-muted-foreground">
            Select a person to use them. Nothing is auto-merged from a matching phone number.
          </p>
          <ul className="grid gap-1.5 text-sm">
            {matches.map((match) => (
              <li key={match.id}>
                <Link className="underline-offset-4 hover:underline" href={`/people/${match.id}`}>
                  {match.first_name} {match.last_name}
                  {match.phone ? ` · ${match.phone}` : ""}
                </Link>
              </li>
            ))}
          </ul>
          {person ? null : (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="confirm_new" />
              Create a new person anyway
            </label>
          )}
        </div>
      ) : null}
      <div>
        <Button type="submit" disabled={pending}>
          {person ? "Save person" : "Create person"}
        </Button>
      </div>
    </form>
  );
}
