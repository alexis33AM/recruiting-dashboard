"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";

import {
  mapSlackUserAction,
  resolveSlackIntakeAction,
  type SlackActionState,
} from "@/app/(app)/actions/slack";
import { ErrorBanner, Field } from "@/components/recruiting/form-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SlackAdminSnapshot } from "@/lib/slack/admin";

const selectClass = "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm";

export function SlackAdminPanel({ snapshot }: { snapshot: SlackAdminSnapshot }) {
  const pending = snapshot.intakes.filter((intake) => intake.status !== "processed" && intake.status !== "ignored");
  const recent = [...snapshot.intakes].reverse().slice(0, 12);
  const unmapped = snapshot.identities.filter((identity) => identity.disposition === "unmapped");

  return (
    <div className="grid gap-3">
      <section className="rounded-lg border border-border p-4">
        <h2 className="text-sm font-medium">Slack connection</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {snapshot.configured
            ? `Events are accepted for team ${snapshot.teamId}. Reporting dates use ${snapshot.timeZone ?? "no timezone yet"}.`
            : `Slack is not configured. Missing ${snapshot.missing.join(", ")}.`}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">
          Link Slack user IDs here. Display names are not identities, and an unknown Slack user does not create a recruiter.
        </p>
      </section>

      <section className="rounded-lg border border-border p-4">
        <h2 className="text-sm font-medium">Unmapped Slack users</h2>
        {unmapped.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No Slack users are waiting for a recruiter link.</p>
        ) : (
          <div className="mt-3 grid gap-3">
            {unmapped.map((identity) => (
              <MapForm
                key={identity.id}
                teamId={identity.teamId}
                slackUserId={identity.slackUserId}
                recruiters={snapshot.recruiters}
              />
            ))}
          </div>
        )}
        {snapshot.teamId ? (
          <MapForm teamId={snapshot.teamId} slackUserId="" recruiters={snapshot.recruiters} />
        ) : null}
      </section>

      <section className="rounded-lg border border-border p-4">
        <h2 className="text-sm font-medium">Pending Slack events</h2>
        {pending.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No events are waiting for attribution or a driver match.</p>
        ) : (
          <div className="mt-3 grid gap-4">
            {pending.map((intake) => (
              <ResolveForm key={intake.id} intake={intake} snapshot={snapshot} />
            ))}
          </div>
        )}
      </section>

      <section className="rounded-lg border border-border p-4">
        <h2 className="text-sm font-medium">Recent Slack events</h2>
        {recent.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">No Slack events have been stored in this process.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-1 pr-3 font-medium">Status</th>
                  <th className="py-1 pr-3 font-medium">Reason</th>
                  <th className="py-1 pr-3 font-medium">Message</th>
                  <th className="py-1 font-medium">Parent ts</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((intake) => (
                  <tr key={intake.id} className="border-t border-border">
                    <td className="py-2 pr-3">{intake.status}</td>
                    <td className="py-2 pr-3">{intake.reason ?? "—"}</td>
                    <td className="max-w-xs truncate py-2 pr-3">{intake.messageText}</td>
                    <td className="py-2 font-mono text-xs">{intake.parentTs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function MapForm({
  teamId,
  slackUserId,
  recruiters,
}: {
  teamId: string;
  slackUserId: string;
  recruiters: SlackAdminSnapshot["recruiters"];
}) {
  const [state, action, pending] = useActionState<SlackActionState | null, FormData>(mapSlackUserAction, null);
  useRefresh(state);
  return (
    <form action={action} className="grid gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      {state?.ok ? <p className="text-sm text-muted-foreground">{state.message}</p> : null}
      <input type="hidden" name="team_id" value={teamId} />
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Slack user ID" htmlFor={`slack-${slackUserId || "new"}`}>
          <Input
            id={`slack-${slackUserId || "new"}`}
            name="slack_user_id"
            defaultValue={slackUserId}
            placeholder="U012ABCDEF"
            required
          />
        </Field>
        <Field label="Link" htmlFor={`disposition-${slackUserId || "new"}`}>
          <select id={`disposition-${slackUserId || "new"}`} name="disposition" className={selectClass} defaultValue="recruiter">
            <option value="recruiter">Existing recruiter</option>
            <option value="not_recruiter">Not a recruiter</option>
          </select>
        </Field>
        <Field label="Recruiter" htmlFor={`recruiter-${slackUserId || "new"}`}>
          <select id={`recruiter-${slackUserId || "new"}`} name="recruiter_id" className={selectClass} defaultValue="">
            <option value="">Select</option>
            {recruiters.map((recruiter) => (
              <option key={recruiter.id} value={recruiter.id}>
                {recruiter.stage_name}
                {recruiter.is_active ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </Field>
        <div className="flex items-end">
          <Button type="submit" disabled={pending}>
            Save link
          </Button>
        </div>
      </div>
    </form>
  );
}

function ResolveForm({
  intake,
  snapshot,
}: {
  intake: SlackAdminSnapshot["intakes"][number];
  snapshot: SlackAdminSnapshot;
}) {
  const [state, action, pending] = useActionState<SlackActionState | null, FormData>(resolveSlackIntakeAction, null);
  useRefresh(state);
  return (
    <form action={action} className="grid gap-2 rounded-md border border-border p-3">
      <ErrorBanner message={state?.ok === false ? state.message : undefined} />
      <p className="text-sm">
        <span className="font-medium">{intake.status}</span>
        {intake.reason ? ` · ${intake.reason}` : ""}
        {intake.error ? ` · ${intake.error}` : ""}
      </p>
      <p className="text-sm text-muted-foreground">{intake.messageText}</p>
      <input type="hidden" name="intake_id" value={intake.id} />
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Recruiter" htmlFor={`resolve-recruiter-${intake.id}`}>
          <select id={`resolve-recruiter-${intake.id}`} name="recruiter_id" className={selectClass} defaultValue={intake.recruiterId ?? ""}>
            <option value="">Unchanged</option>
            {snapshot.recruiters.filter((recruiter) => recruiter.is_active).map((recruiter) => (
              <option key={recruiter.id} value={recruiter.id}>
                {recruiter.stage_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Existing person" htmlFor={`resolve-person-${intake.id}`}>
          <select id={`resolve-person-${intake.id}`} name="person_id" className={selectClass} defaultValue={intake.personId ?? ""}>
            <option value="">Unchanged</option>
            {snapshot.people.map((person) => (
              <option key={person.id} value={person.id}>
                {person.first_name} {person.last_name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Or first name" htmlFor={`resolve-first-${intake.id}`}>
          <Input id={`resolve-first-${intake.id}`} name="first_name" />
        </Field>
        <Field label="Last name" htmlFor={`resolve-last-${intake.id}`}>
          <Input id={`resolve-last-${intake.id}`} name="last_name" />
        </Field>
        <Field label="Reporting date" htmlFor={`resolve-date-${intake.id}`}>
          <Input id={`resolve-date-${intake.id}`} name="reporting_date" type="date" defaultValue={intake.reportingDate ?? ""} />
        </Field>
      </div>
      <div className="flex gap-2">
        <Button type="submit" name="intent" value="resolve" disabled={pending}>
          Resolve
        </Button>
        <Button type="submit" name="intent" value="retry" variant="outline" disabled={pending}>
          Retry
        </Button>
        <Button type="submit" name="intent" value="ignore" variant="outline" disabled={pending}>
          Ignore
        </Button>
      </div>
    </form>
  );
}

function useRefresh(state: SlackActionState | null) {
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);
}
