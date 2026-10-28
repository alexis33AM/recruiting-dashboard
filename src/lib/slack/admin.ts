import { getOrganizationTimezone } from "@/lib/config/organization";
import { getLocalRecruitingAccess } from "@/lib/recruiting/local-store";
import { parseConfirmedDriverName } from "@/lib/slack/driver-text";
import type { SlackDeps } from "@/lib/slack/evaluate";
import { evaluateIntake, publishIntakeFeedback } from "@/lib/slack/evaluate";
import { isSlackUserId } from "@/lib/slack/mentions";
import { readSlackConfig } from "@/lib/slack/config";
import { getSlackRepository } from "@/lib/slack/repository";
import { isRealIsoDate } from "@/lib/slack/reporting-date";

export async function mapSlackUser(
  deps: SlackDeps,
  input: {
    teamId: string;
    slackUserId: string;
    disposition: "recruiter" | "not_recruiter";
    recruiterId: string | null;
  },
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!isSlackUserId(input.slackUserId)) {
    return { ok: false, message: "Enter a Slack user ID such as U123. Display names are not used." };
  }
  if (input.disposition === "recruiter") {
    if (!input.recruiterId) return { ok: false, message: "Select an existing recruiter." };
    const recruiter = await deps.db.getRecruiter(input.recruiterId);
    if (!recruiter) return { ok: false, message: "That recruiter does not exist. A Slack user cannot create one." };
  }
  const before = deps.repo.listIdentities().length;
  deps.repo.mapIdentity({
    teamId: input.teamId,
    slackUserId: input.slackUserId,
    disposition: input.disposition,
    recruiterId: input.disposition === "recruiter" ? input.recruiterId : null,
    now: deps.runtime.now().toISOString(),
  });
  if (deps.repo.listIdentities().length > before + 1) {
    return { ok: false, message: "Mapping created an unexpected identity." };
  }
  await reprocessOpen(deps);
  return { ok: true };
}

export async function resolveSlackIntake(
  deps: SlackDeps,
  input: {
    intakeId: string;
    ignore?: boolean;
    retry?: boolean;
    recruiterId?: string | null;
    personId?: string | null;
    driverName?: string | null;
    reportingDate?: string | null;
  },
): Promise<{ ok: true } | { ok: false; message: string }> {
  const intake = deps.repo.getIntake(input.intakeId);
  if (!intake) return { ok: false, message: "Slack event not found." };
  const now = deps.runtime.now().toISOString();

  if (input.ignore) {
    if (intake.status === "processed") {
      return { ok: false, message: "This event is already recorded. Ignoring it will not delete the driver record." };
    }
    intake.status = "ignored";
    intake.reason = "ignored_by_admin";
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    await publishIntakeFeedback(deps, intake);
    return { ok: true };
  }

  if (intake.status === "processed" && intake.driverRecordId && intake.outcome !== "same_record_return") {
    try {
      if (input.recruiterId && input.recruiterId !== intake.recruiterId) {
        const recruiter = await deps.db.getRecruiter(input.recruiterId);
        if (!recruiter?.is_active) return { ok: false, message: "Select an active recruiter." };
        const fromId = intake.recruiterId;
        await deps.db.correctUnhiredArrival({ record_id: intake.driverRecordId, recruiter_id: recruiter.id });
        intake.recruiterId = recruiter.id;
        intake.corrections.push({ at: now, bySlackUserId: null, field: "recruiter", fromId, toId: recruiter.id });
        intake.reason = "correction_applied";
      }
      if (input.personId && input.personId !== intake.personId) {
        const fromId = intake.personId;
        await deps.db.correctUnhiredArrival({ record_id: intake.driverRecordId, person_id: input.personId });
        intake.personId = input.personId;
        intake.corrections.push({ at: now, bySlackUserId: null, field: "person", fromId, toId: input.personId });
        intake.reason = "correction_applied";
      }
    } catch {
      intake.reason = "correction_refused";
      intake.updatedAt = now;
      deps.repo.saveIntake(intake);
      await publishIntakeFeedback(deps, intake);
      return { ok: false, message: "That correction was not applied. Hire dates, bonuses, and employment were left unchanged." };
    }
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    await publishIntakeFeedback(deps, intake);
    return { ok: true };
  }

  if (intake.status === "processed") {
    return { ok: false, message: "This return kept the original recruiter. It cannot be reassigned from Slack." };
  }

  if (input.recruiterId) {
    const recruiter = await deps.db.getRecruiter(input.recruiterId);
    if (!recruiter?.is_active) return { ok: false, message: "Select an active recruiter." };
    intake.confirmedRecruiterId = recruiter.id;
  }
  if (input.personId) {
    const person = await deps.db.getPerson(input.personId);
    if (!person) return { ok: false, message: "Select an existing person." };
    intake.confirmedPersonId = person.id;
    intake.confirmedDriverName = null;
  } else if (input.driverName) {
    const name = parseConfirmedDriverName(input.driverName);
    if (!name) return { ok: false, message: "Enter a first and last name." };
    intake.confirmedDriverName = name;
    intake.confirmedPersonId = null;
  }
  if (input.reportingDate) {
    if (!isRealIsoDate(input.reportingDate)) return { ok: false, message: "Enter a valid reporting date." };
    intake.confirmedReportingDate = input.reportingDate;
  }
  if (intake.status === "ignored" || intake.status === "failed") {
    intake.status = "pending_review";
    intake.reason = null;
    intake.error = null;
  }
  intake.updatedAt = now;
  deps.repo.saveIntake(intake);
  if (!input.retry && !input.recruiterId && !input.personId && !input.driverName && !input.reportingDate) {
    return { ok: false, message: "Choose a recruiter, driver, or reporting date." };
  }
  await evaluateIntake(deps, intake);
  await publishIntakeFeedback(deps, intake);
  return { ok: true };
}

export async function readSlackAdminSnapshot() {
  const loaded = readSlackConfig();
  const db = getLocalRecruitingAccess();
  const repo = getSlackRepository();
  const [recruiters, people] = await Promise.all([db.listRecruiters(), db.listPeople()]);
  return {
    configured: loaded.ok,
    missing: loaded.ok ? [] : loaded.missing,
    teamId: loaded.ok ? loaded.config.teamId : null,
    timeZone: getOrganizationTimezone(),
    identities: repo.listIdentities().map((identity) => ({
      id: identity.id,
      teamId: identity.teamId,
      slackUserId: identity.slackUserId,
      disposition: identity.disposition,
      recruiterId: identity.recruiterId,
    })),
    intakes: repo.listIntakes().map((intake) => ({
      id: intake.id,
      status: intake.status,
      reason: intake.reason,
      messageText: intake.messageText,
      parentTs: intake.parentTs,
      recruiterId: intake.recruiterId,
      personId: intake.personId,
      driverRecordId: intake.driverRecordId,
      reportingDate: intake.reportingDate,
      error: intake.error,
      outcome: intake.outcome,
    })),
    recruiters: recruiters.map((recruiter) => ({
      id: recruiter.id,
      stage_name: recruiter.stage_name,
      is_active: recruiter.is_active,
    })),
    people: people.map((person) => ({
      id: person.id,
      first_name: person.first_name,
      last_name: person.last_name,
    })),
  };
}

export type SlackAdminSnapshot = Awaited<ReturnType<typeof readSlackAdminSnapshot>>;

async function reprocessOpen(deps: SlackDeps) {
  for (const intake of deps.repo.listIntakes()) {
    if (intake.status === "processed" || intake.status === "ignored") continue;
    await evaluateIntake(deps, intake);
    await publishIntakeFeedback(deps, intake);
  }
}
