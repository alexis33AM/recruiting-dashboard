import type { RecruitingDataAccess } from "@/lib/recruiting/data-access";
import { toUserFacingError } from "@/lib/recruiting/errors";
import type { RecruitingService } from "@/lib/recruiting/operations";
import type { DriverName } from "@/lib/slack/driver-text";
import type { SlackOutcome, SlackRecordPolicy } from "@/lib/slack/types";

export function slackMarker(channelId: string, parentTs: string): string {
  return `slack-parent:${channelId}:${parentTs}`;
}

export type LifecycleCommit =
  | { ok: true; outcome: SlackOutcome; driverRecordId: string; recruiterId: string; personId: string }
  | { ok: false; pending: true; reason: string }
  | { ok: false; failed: true; error: string };

const REVIEW_REASONS = new Set([
  "return_requires_ended_episode",
  "return_requires_new_record",
  "return_must_use_existing_record",
  "invalid_return_date",
  "already_active",
  "inactive_recruiter",
  "invalid_employment_dates",
]);

export async function commitSlackLifecycle(
  db: RecruitingDataAccess,
  service: RecruitingService,
  input: {
    personId: string | null;
    driverName: DriverName | null;
    recruiterId: string | null;
    reportingDate: string;
    channelId: string;
    parentTs: string;
    driverIndex?: number;
    driverCount?: number;
    policy: SlackRecordPolicy;
    explicitlyConfirmedRecruiter: boolean;
    explicitlyConfirmedDriver: boolean;
  },
): Promise<LifecycleCommit> {
  try {
    const total = input.driverCount ?? 1;
    const marker =
      total > 1
        ? `${slackMarker(input.channelId, input.parentTs)}:${input.driverIndex ?? 0}`
        : slackMarker(input.channelId, input.parentTs);
    const records = await db.listDriverRecords();
    const marked = records.find((record) => (record.notes ?? "").includes(marker));
    if (marked) {
      const others = records.filter((record) => record.person_id === marked.person_id && record.id !== marked.id);
      return {
        ok: true,
        outcome: others.length > 0 ? "new_record_return" : "arrival",
        driverRecordId: marked.id,
        recruiterId: marked.recruiter_id,
        personId: marked.person_id,
      };
    }

    let personId = input.personId;
    if (!personId) {
      if (!input.driverName) {
        return { ok: false, pending: true, reason: "unrecognized_driver" };
      }
      if (!input.recruiterId) {
        return { ok: false, pending: true, reason: "no_recruiter" };
      }
      if (input.policy === "hold" && !input.explicitlyConfirmedRecruiter) {
        return { ok: false, pending: true, reason: "automation_hold" };
      }
      const created = await service.createPerson({
        first_name: input.driverName.first,
        last_name: input.driverName.last,
        phone: null,
      });
      if (!created.created || !created.person) {
        return { ok: false, pending: true, reason: "ambiguous_driver" };
      }
      personId = created.person.id;
      const createdRecord = await db.insertDriverRecord({
        person_id: personId,
        recruiter_id: input.recruiterId,
        arrived_on: input.reportingDate,
        hired_on: null,
        notes: marker,
      });
      return {
        ok: true,
        outcome: "arrival",
        driverRecordId: createdRecord.id,
        recruiterId: input.recruiterId,
        personId,
      };
    }

    const personRecords = records.filter((record) => record.person_id === personId);
    if (personRecords.length === 0) {
      if (!input.recruiterId) return { ok: false, pending: true, reason: "no_recruiter" };
      if (input.policy === "hold" && !input.explicitlyConfirmedRecruiter) {
        return { ok: false, pending: true, reason: "automation_hold" };
      }
      const createdRecord = await db.insertDriverRecord({
        person_id: personId,
        recruiter_id: input.recruiterId,
        arrived_on: input.reportingDate,
        hired_on: null,
        notes: marker,
      });
      return {
        ok: true,
        outcome: "arrival",
        driverRecordId: createdRecord.id,
        recruiterId: input.recruiterId,
        personId,
      };
    }

    if (personRecords.some((record) => record.isActive)) {
      return { ok: false, pending: true, reason: "return_requires_ended_episode" };
    }

    let preview;
    try {
      preview = await db.previewReturn({ person_id: personId, return_date: input.reportingDate });
    } catch (error) {
      const mapped = toUserFacingError(error);
      if (REVIEW_REASONS.has(mapped.code)) {
        return { ok: false, pending: true, reason: mapped.code };
      }
      return { ok: false, failed: true, error: errorMessage(error) };
    }

    if (preview.routing === "same_record") {
      if (
        input.policy === "hold" &&
        !input.explicitlyConfirmedDriver &&
        !input.explicitlyConfirmedRecruiter
      ) {
        return { ok: false, pending: true, reason: "automation_hold" };
      }
      const detail = await db.getDriverRecordDetail(preview.sourceRecordId, input.reportingDate);
      const already = detail?.episodes.some(
        (episode) => episode.started_on === input.reportingDate && episode.ended_on === null,
      );
      if (!already) {
        await db.recordReturn({
          person_id: personId,
          return_date: input.reportingDate,
          arrived_on: null,
          recruiter_id: null,
          notes: null,
        });
      }
      return {
        ok: true,
        outcome: "same_record_return",
        driverRecordId: preview.sourceRecordId,
        recruiterId: preview.recruiterId,
        personId,
      };
    }

    if (!input.recruiterId) return { ok: false, pending: true, reason: "no_recruiter" };
    if (input.policy === "hold" && !input.explicitlyConfirmedRecruiter) {
      return { ok: false, pending: true, reason: "automation_hold" };
    }
    const created = await db.recordReturn({
      person_id: personId,
      return_date: input.reportingDate,
      arrived_on: input.reportingDate,
      recruiter_id: input.recruiterId,
      notes: marker,
    });
    return {
      ok: true,
      outcome: "new_record_return",
      driverRecordId: created.driverRecordId,
      recruiterId: input.recruiterId,
      personId,
    };
  } catch (error) {
    const mapped = toUserFacingError(error);
    if (REVIEW_REASONS.has(mapped.code)) {
      return { ok: false, pending: true, reason: mapped.code };
    }
    return { ok: false, failed: true, error: errorMessage(error) };
  }
}

function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : "unknown database error";
  return message.slice(0, 300);
}
