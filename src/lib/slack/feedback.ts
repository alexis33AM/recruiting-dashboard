import type { SlackIntake } from "@/lib/slack/types";

export function feedbackContent(
  intake: SlackIntake,
  recruiterName: string | null,
): { key: string; text: string } | null {
  if (intake.reason === "correction_applied") {
    return {
      key: `correction-applied|${intake.recruiterId ?? ""}|${intake.personId ?? ""}`,
      text: recruiterName
        ? `Correction recorded. Recruiter is now ${recruiterName}. Hire date and bonuses were not changed.`
        : "Correction recorded. Hire date and bonuses were not changed.",
    };
  }
  if (intake.reason === "correction_refused") {
    return {
      key: "correction-refused",
      text: "That correction was not applied. Hire dates, bonuses, and closed employment stay unchanged.",
    };
  }
  if (intake.editNote && intake.status === "processed") {
    return { key: `edit|${intake.editNote}`, text: intake.editNote };
  }
  if (intake.status === "processed" && intake.outcome === "same_record_return") {
    return {
      key: `processed|same-record|${intake.driverRecordId ?? ""}`,
      text: "Return linked on the existing driver record. Original recruiter kept. No new Arrival.",
    };
  }
  if (intake.status === "processed" && recruiterName) {
    return {
      key: `processed|${intake.outcome ?? ""}|${intake.recruiterId ?? ""}|${intake.driverRecordId ?? ""}`,
      text: `Recruiter attributed: ${recruiterName}. Driver record linked successfully.`,
    };
  }
  if (intake.status === "ignored") {
    return { key: "ignored", text: "This thread will not be recorded." };
  }
  if (intake.reason === "unknown_slack_user") {
    return {
      key: `unknown|${intake.evidenceUserIds.join(",")}`,
      text: "Recruiter identity could not be matched. An administrator must link the Slack account to an existing recruiter.",
    };
  }
  if (intake.reason === "multiple_recruiters" || intake.reason === "conflicting_evidence") {
    return {
      key: intake.reason,
      text: "Multiple recruiters were identified. Please confirm the responsible recruiter before this event is recorded. A mapped recruiter can reply: confirm recruiter <@U…>",
    };
  }
  if (intake.reason === "no_recruiter") {
    return {
      key: "no-recruiter",
      text: "No recruiter was identified. A mapped recruiter can reply: confirm recruiter <@U…>",
    };
  }
  if (intake.reason === "ambiguous_driver" || intake.reason === "similar_driver") {
    return {
      key: intake.reason,
      text: "Multiple possible driver matches were found. Please resolve the driver identity before processing.",
    };
  }
  if (intake.reason === "unrecognized_driver") {
    return {
      key: "unrecognized-driver",
      text: "The driver name could not be read from this message. A mapped recruiter can reply: confirm driver First Last",
    };
  }
  if (intake.reason === "reporting_date_unavailable") {
    return {
      key: "reporting-date",
      text: "The reporting date could not be determined. A mapped recruiter can reply: confirm date YYYY-MM-DD",
    };
  }
  if (intake.reason === "inactive_recruiter") {
    return {
      key: "inactive-recruiter",
      text: "The linked recruiter is inactive and cannot be used for a new record. An administrator must resolve this thread.",
    };
  }
  if (intake.reason === "return_requires_ended_episode" || intake.reason === "open_employment") {
    return {
      key: "missing-ended-episode",
      text: "This person does not have an ended employment episode, so the return was not recorded.",
    };
  }
  if (intake.reason === "automation_hold") {
    return {
      key: "automation-hold",
      text: "This event is waiting for an administrator to confirm it before anything is recorded.",
    };
  }
  if (intake.reason === "thread_history_unavailable") {
    return {
      key: "thread-history",
      text: "Thread history could not be read, so nothing was recorded. An administrator can retry after access is fixed.",
    };
  }
  if (intake.status === "failed") {
    return {
      key: `failed|${intake.error ?? ""}`,
      text: "This event could not be recorded. An administrator can retry it. Nothing statistical was duplicated.",
    };
  }
  return null;
}
