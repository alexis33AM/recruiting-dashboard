"use client";

import { useState } from "react";

import { importOrganizationAction } from "@/app/(app)/actions/organization";
import { parseOrganization } from "@/lib/recruiting/import-organization";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const PLACEHOLDER = `Niš
Manager: Aleksa
Team Leader: Greg Stone
- Cody

Belgrade
Manager: Ross Hall
Team Leader: Damon Black
- Zane Smith`;

export function OrganizationImport() {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const parsed = text.trim() ? parseOrganization(text) : null;

  return (
    <Card className="shadow-none lg:col-span-2">
      <CardHeader className="border-b">
        <CardTitle>Import organization</CardTitle>
        <CardDescription>
          Paste the hierarchy, preview it, then import. Similar names are not merged. Historical recruiting records stay as they are.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        <textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={PLACEHOLDER}
          className="min-h-48 w-full rounded-md border bg-transparent p-3 font-mono text-xs"
          spellCheck={false}
        />
        {parsed ? (
          <div className="space-y-1 text-sm">
            <p>
              {parsed.offices} offices · {parsed.managers} managers · {parsed.teamLeaders} team leaders · {parsed.recruiters} recruiters
            </p>
            {parsed.errors.map((error) => (
              <p key={error} className="text-destructive">
                {error}
              </p>
            ))}
            {parsed.warnings.map((warning) => (
              <p key={warning} className="text-muted-foreground">
                {warning}
              </p>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Preview appears after you paste a hierarchy.</p>
        )}
        <Button
          type="button"
          disabled={pending || !parsed || parsed.errors.length > 0}
          onClick={() => {
            setPending(true);
            setMessage("");
            void importOrganizationAction(text)
              .then((result) => {
                setMessage(
                  result.ok
                    ? `Imported ${result.recruiters} recruiters.${result.warnings.length ? ` ${result.warnings.length} warnings.` : ""}`
                    : result.errors[0] ?? "Import failed.",
                );
              })
              .finally(() => setPending(false));
          }}
        >
          {pending ? "Importing" : "Import organization"}
        </Button>
        {message ? <p className="text-sm">{message}</p> : null}
      </CardContent>
    </Card>
  );
}
