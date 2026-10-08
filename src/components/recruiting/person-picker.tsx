"use client";

import { useMemo, useState, useTransition } from "react";

import { searchPeopleAction } from "@/app/(app)/actions/recruiting";
import { ErrorBanner, Field } from "@/components/recruiting/form-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Person } from "@/lib/recruiting/types";

export function PersonPicker({
  name = "person_id",
  initialPerson,
}: {
  name?: string;
  initialPerson?: Person | null;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Person[]>([]);
  const [selected, setSelected] = useState<Person | null>(initialPerson ?? null);
  const [message, setMessage] = useState<string | undefined>();
  const [pending, startTransition] = useTransition();

  const selectedLabel = useMemo(() => {
    if (!selected) {
      return "No person selected. Search and choose an existing person.";
    }
    return `${selected.first_name} ${selected.last_name}${selected.phone ? ` · ${selected.phone}` : ""}`;
  }, [selected]);

  function runSearch() {
    startTransition(async () => {
      const result = await searchPeopleAction(query);
      if (!result.ok) {
        setMessage(result.message);
        setResults([]);
        return;
      }
      setMessage(undefined);
      setResults(result.people);
    });
  }

  return (
    <div className="grid gap-2">
      <input type="hidden" name={name} value={selected?.id ?? ""} required />
      <Field label="Person" htmlFor="person-search" hint="Never auto-linked from phone. Staff must select a person.">
        <div className="flex gap-2">
          <Input
            id="person-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search first name, last name, or phone"
          />
          <Button type="button" variant="outline" onClick={runSearch} disabled={pending}>
            Search
          </Button>
        </div>
      </Field>
      <p className="text-sm text-muted-foreground">{selectedLabel}</p>
      <ErrorBanner message={message} />
      {results.length > 0 ? (
        <ul className="grid gap-1 rounded-md border border-border p-2 text-sm">
          {results.map((person) => (
            <li key={person.id}>
              <button
                type="button"
                className="w-full rounded px-2 py-1 text-left hover:bg-muted"
                onClick={() => {
                  setSelected(person);
                  setResults([]);
                }}
              >
                {person.first_name} {person.last_name}
                {person.phone ? ` · ${person.phone}` : " · no phone"}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
