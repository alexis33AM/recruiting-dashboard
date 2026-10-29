import type { RecruitingDataAccess } from "@/lib/recruiting/data-access";
import type { RecruitingService } from "@/lib/recruiting/operations";
import type { Recruiter } from "@/lib/recruiting/types";
import { isLeadershipStage } from "@/lib/recruiting/organization";
import { decideAttribution, directoryRecruiterLinks, recruiterForDisplayName, recruitersNamedInText } from "@/lib/slack/attribution";
import { parseSlackCommand } from "@/lib/slack/commands";
import { matchDriverPeople, parseConfirmedDriverName, parseDriverName, parseDriverNames, phoneConflicts, type DriverName } from "@/lib/slack/driver-text";
import { feedbackContent } from "@/lib/slack/feedback";
import { commitSlackLifecycle } from "@/lib/slack/lifecycle";
import { enrichSlackText, mentionLabels } from "@/lib/slack/mentions";
import { isBotMessage, mentionsOn } from "@/lib/slack/parse-event";
import type { SlackRepository } from "@/lib/slack/repository";
import { calendarDateFromSlackTs } from "@/lib/slack/reporting-date";
import type { NormalizedSlackMessage, SlackDirectoryUser, SlackIntake, SlackProcessingStatus, SlackReply, SlackRuntime } from "@/lib/slack/types";

export type SlackDeps = {
  db: RecruitingDataAccess;
  service: RecruitingService;
  repo: SlackRepository;
  runtime: SlackRuntime;
};

export async function evaluateIntake(deps: SlackDeps, intake: SlackIntake): Promise<void> {
  const now = deps.runtime.now().toISOString();
  if (!intake.threadFetchedAt) {
    const fetched = await deps.runtime.fetchReplies({ channel: intake.channelId, threadTs: intake.parentTs });
    if (!fetched.ok) {
      intake.status = "pending_review";
      intake.reason = "thread_history_unavailable";
      intake.error = fetched.error;
      intake.updatedAt = now;
      deps.repo.saveIntake(intake);
      return;
    }
    for (const message of fetched.messages) {
      if (message.ts === intake.parentTs || isBotMessage(message) || isCommandOrEmpty(message)) continue;
      deps.repo.upsertReply(replyFromMessage(intake, message));
    }
    intake.threadFetchedAt = now;
  }

  const replies = deps.repo
    .listReplies(intake.teamId, intake.channelId, intake.parentTs)
    .filter((reply) => !reply.botId);
  const recruiters = await deps.db.listRecruiters();
  await applyCommands(deps, intake, replies, recruiters, now);
  if (intake.status === "ignored") {
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  }

  const conversational = replies.filter((reply) => !parseSlackCommand(reply.text));
  const firstReply = firstThreadReply(conversational);
  const decision = attributionFromThread(intake.messageText, intake.mentionUserIds, firstReply);
  const mentionIds = unique([
    ...intake.mentionUserIds,
    ...conversational.flatMap((reply) => reply.mentionUserIds),
  ]);
  const replyAuthorIds = conversational.flatMap((reply) => (reply.userId ? [reply.userId] : []));
  const authorUserIds = intake.authorUserId ? [intake.authorUserId] : [];
  const evidenceIds = unique([...mentionIds, ...replyAuthorIds, ...authorUserIds]);
  for (const userId of evidenceIds) deps.repo.ensureUnmapped(intake.teamId, userId, now);
  intake.evidenceUserIds = evidenceIds;

  await linkRosterFromDirectory(deps, recruiters, now);
  bindLabeledMentions(deps, intake, conversational, recruiters, now);
  const identities = deps.repo.listIdentities().filter((identity) => identity.teamId === intake.teamId);
  const chosenMentions = firstRecruiterMention(decision.mentionUserIds, identities, recruiters);
  let attribution = decideAttribution({
    mentionUserIds: chosenMentions,
    replyUserIds: decision.replyUserIds,
    identities,
    recruiters,
    confirmedRecruiterId: intake.confirmedRecruiterId,
  });
  if (attribution.status !== "candidate") {
    const named = recruitersNamedInText(decision.nameText, recruiters);
    const recruiterId = preferredNamedRecruiter(named, recruiters);
    if (recruiterId) {
      rememberMentionedRecruiter(deps, intake.teamId, decision.mentionUserIds, recruiterId, now);
      attribution = { status: "candidate", recruiterId, reason: "mention" };
    }
  }
  if (intake.status === "processed" && intake.reason === "correction_applied") {
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  }
  if (
    intake.status === "processed" &&
    intake.driverRecordId &&
    attribution.status === "candidate" &&
    attribution.reason === "mention"
  ) {
    await replaceUnhiredRecruiter(deps, intake, attribution.recruiterId, now);
    return;
  }
  if (intake.status === "processed") {
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  }

  if (attribution.status === "candidate") {
    intake.suggestedRecruiterId = attribution.recruiterId;
    intake.recruiterId = attribution.recruiterId;
  } else if (attribution.reason !== "no_recruiter") {
    intake.recruiterId = null;
    intake.suggestedRecruiterId = null;
    intake.status = attribution.status;
    intake.reason = attribution.reason;
    intake.error = null;
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  } else {
    intake.recruiterId = null;
    intake.suggestedRecruiterId = null;
  }

  const people = await deps.db.listPeople();
  const driver = resolveDrivers(intake, people);
  if (driver.kind === "pending") {
    intake.status = "pending_driver_match";
    intake.reason = driver.reason;
    intake.error = null;
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  }

  const reportingDate = intake.confirmedReportingDate ?? calendarDateFromSlackTs(intake.parentTs, deps.runtime.timeZone);
  if (!reportingDate) {
    intake.status = "pending_review";
    intake.reason = "reporting_date_unavailable";
    intake.error = null;
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  }
  intake.reportingDate = reportingDate;

  if (intake.driverRecordId && intake.outcome) {
    intake.status = "processed";
    intake.reason = null;
    intake.error = null;
    intake.processedAt = intake.processedAt ?? now;
    intake.updatedAt = now;
    deps.repo.saveIntake(intake);
    return;
  }

  const explicitlyConfirmedDriver = Boolean(intake.confirmedPersonId || intake.confirmedDriverName);
  let firstRecord: { outcome: SlackIntake["outcome"]; driverRecordId: string; personId: string; recruiterId: string } | null =
    null;
  for (let index = 0; index < driver.drivers.length; index += 1) {
    const item = driver.drivers[index];
    if (!item) continue;
    const committed = await commitSlackLifecycle(deps.db, deps.service, {
      personId: item.personId,
      driverName: item.driverName,
      recruiterId: intake.recruiterId,
      reportingDate,
      channelId: intake.channelId,
      parentTs: intake.parentTs,
      driverIndex: index,
      driverCount: driver.drivers.length,
      policy: deps.runtime.recordPolicy,
      explicitlyConfirmedRecruiter: Boolean(intake.confirmedRecruiterId),
      explicitlyConfirmedDriver,
    });
    if (!committed.ok) {
      if ("pending" in committed) {
        intake.status = statusForReason(committed.reason);
        intake.reason = committed.reason;
        intake.error = null;
      } else {
        intake.status = "failed";
        intake.reason = "database_error";
        intake.error = committed.error;
      }
      intake.updatedAt = now;
      deps.repo.saveIntake(intake);
      return;
    }
    if (index === 0) {
      firstRecord = {
        outcome: committed.outcome,
        driverRecordId: committed.driverRecordId,
        personId: committed.personId,
        recruiterId: committed.recruiterId,
      };
    }
  }
  if (firstRecord) {
    intake.outcome = firstRecord.outcome;
    intake.driverRecordId = firstRecord.driverRecordId;
    intake.personId = firstRecord.personId;
    intake.recruiterId = firstRecord.recruiterId;
  }
  intake.status = "processed";
  intake.reason = null;
  intake.error = null;
  intake.reportingDate = reportingDate;
  intake.processedAt = now;
  intake.updatedAt = now;
  deps.repo.saveIntake(intake);
}

export async function publishIntakeFeedback(deps: SlackDeps, intake: SlackIntake): Promise<void> {
  const recruiters = await deps.db.listRecruiters();
  const recruiterName = recruiters.find((recruiter) => recruiter.id === intake.recruiterId)?.stage_name ?? null;
  const content = feedbackContent(intake, recruiterName);
  if (!content || intake.feedbackKey === content.key) return;
  const result = await deps.runtime.postMessage({
    channel: intake.channelId,
    threadTs: intake.parentTs,
    text: content.text,
  });
  if (result.ok) {
    intake.feedbackKey = content.key;
    intake.feedbackError = null;
  } else if (result.error === "rate_limited") {
    intake.feedbackError = "rate_limited";
  } else {
    intake.feedbackKey = content.key;
    intake.feedbackError = result.error ?? "post_failed";
  }
  intake.updatedAt = deps.runtime.now().toISOString();
  deps.repo.saveIntake(intake);
}

async function linkRosterFromDirectory(deps: SlackDeps, recruiters: Recruiter[], now: string) {
  const lookup = deps.runtime.lookupUsers;
  if (!lookup) return;
  const runtime = deps.runtime as SlackRuntime & { directoryUsers?: SlackDirectoryUser[] };
  if (!runtime.directoryUsers) {
    const loaded = await lookup();
    runtime.directoryUsers = loaded.ok ? loaded.users : [];
  }
  for (const link of directoryRecruiterLinks(runtime.directoryUsers, recruiters)) {
    const existing = deps.repo.findIdentity(deps.runtime.teamId, link.slackUserId);
    if (existing?.disposition === "not_recruiter") continue;
    if (existing?.disposition === "recruiter" && existing.recruiterId && existing.recruiterId !== link.recruiterId) continue;
    deps.repo.mapIdentity({
      teamId: deps.runtime.teamId,
      slackUserId: link.slackUserId,
      disposition: "recruiter",
      recruiterId: link.recruiterId,
      now,
    });
  }
}

async function replaceUnhiredRecruiter(deps: SlackDeps, intake: SlackIntake, recruiterId: string, now: string) {
  if (intake.driverRecordId && recruiterId !== intake.recruiterId) {
    try {
      await deps.db.correctUnhiredArrival({ record_id: intake.driverRecordId, recruiter_id: recruiterId });
      intake.corrections.push({
        at: now,
        bySlackUserId: null,
        field: "recruiter",
        fromId: intake.recruiterId,
        toId: recruiterId,
      });
      intake.recruiterId = recruiterId;
      intake.suggestedRecruiterId = recruiterId;
    } catch {
      // A hired record stays with the recruiter already saved.
    }
  }
  intake.updatedAt = now;
  deps.repo.saveIntake(intake);
}

function preferredNamedRecruiter(ids: string[], recruiters: Recruiter[]): string | null {
  const rows = ids
    .map((id) => recruiters.find((recruiter) => recruiter.id === id))
    .filter((recruiter): recruiter is Recruiter => Boolean(recruiter));
  return rows.find((recruiter) => !isLeadershipStage(recruiter.stage_name))?.id ?? rows[0]?.id ?? null;
}

function firstRecruiterMention(
  mentionIds: string[],
  identities: { slackUserId: string; disposition: string; recruiterId: string | null }[],
  recruiters: Recruiter[],
): string[] {
  const ranked: { id: string; leader: boolean }[] = [];
  for (const slackUserId of mentionIds) {
    const identity = identities.find((row) => row.slackUserId === slackUserId && row.disposition === "recruiter");
    const recruiter = recruiters.find((row) => row.id === identity?.recruiterId && row.is_active);
    if (!recruiter) continue;
    ranked.push({ id: slackUserId, leader: isLeadershipStage(recruiter.stage_name) });
  }
  const recruitersOnly = ranked.filter((row) => !row.leader);
  if (recruitersOnly[0]) return [recruitersOnly[0].id];
  if (ranked[0]) return [ranked[0].id];
  return mentionIds;
}

function firstThreadReply(replies: SlackReply[]): SlackReply | null {
  return [...replies].sort((left, right) => (left.ts < right.ts ? -1 : 1))[0] ?? null;
}

/** The first thread message decides. A tag assigns the tagged person. Plain text assigns the writer. */
function attributionFromThread(
  parentText: string,
  parentMentionIds: string[],
  firstReply: SlackReply | null,
): { mentionUserIds: string[]; replyUserIds: string[]; nameText: string } {
  if (!firstReply) {
    return { mentionUserIds: parentMentionIds, replyUserIds: [], nameText: recruiterNameText(parentText, []) };
  }
  if (firstReply.mentionUserIds.length > 0) {
    return { mentionUserIds: firstReply.mentionUserIds, replyUserIds: [], nameText: firstReply.text };
  }
  return {
    mentionUserIds: [],
    replyUserIds: firstReply.userId ? [firstReply.userId] : [],
    nameText: "",
  };
}

function recruiterNameText(parentText: string, replies: SlackReply[]): string {
  const driver = parseDriverName(parentText);
  const parent = driver ? parentText.replace(new RegExp(escapeRegExp(`${driver.first} ${driver.last}`), "i"), " ") : parentText;
  return [parent, ...replies.map((reply) => reply.text)].join("\n");
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rememberMentionedRecruiter(
  deps: SlackDeps,
  teamId: string,
  mentionIds: string[],
  recruiterId: string,
  now: string,
) {
  if (mentionIds.length !== 1) return;
  const slackUserId = mentionIds[0];
  if (!slackUserId) return;
  const existing = deps.repo.findIdentity(teamId, slackUserId);
  if (existing && existing.disposition !== "unmapped") return;
  deps.repo.mapIdentity({
    teamId,
    slackUserId,
    disposition: "recruiter",
    recruiterId,
    now,
  });
}

function bindLabeledMentions(
  deps: SlackDeps,
  intake: SlackIntake,
  replies: SlackReply[],
  recruiters: Recruiter[],
  now: string,
) {
  const texts = [intake.messageText, ...replies.map((reply) => reply.text)];
  for (const text of texts) {
    for (const mention of mentionLabels(text)) {
      const existing = deps.repo.findIdentity(intake.teamId, mention.userId);
      if (existing && existing.disposition !== "unmapped") continue;
      const recruiterId = recruiterForDisplayName(mention.label, recruiters);
      if (!recruiterId) continue;
      deps.repo.mapIdentity({
        teamId: intake.teamId,
        slackUserId: mention.userId,
        disposition: "recruiter",
        recruiterId,
        now,
      });
    }
  }
}

function resolveDrivers(
  intake: SlackIntake,
  people: Awaited<ReturnType<RecruitingDataAccess["listPeople"]>>,
): { kind: "ready"; drivers: { personId: string | null; driverName: DriverName | null }[] } | { kind: "pending"; reason: string } {
  if (intake.confirmedPersonId) {
    const person = people.find((row) => row.id === intake.confirmedPersonId);
    if (!person) return { kind: "pending", reason: "ambiguous_driver" };
    const phones = phoneConflicts(people, intake.messageText, person.id);
    if (phones.length > 0) return { kind: "pending", reason: "ambiguous_driver" };
    return { kind: "ready", drivers: [{ personId: person.id, driverName: null }] };
  }
  const names = intake.confirmedDriverName ? [intake.confirmedDriverName] : parseDriverNames(intake.messageText);
  if (!names || names.length === 0) return { kind: "pending", reason: "unrecognized_driver" };
  const drivers: { personId: string | null; driverName: DriverName | null }[] = [];
  for (const name of names) {
    const matched = matchDriverPeople(people, name);
    if (matched.status === "ambiguous") return { kind: "pending", reason: "ambiguous_driver" };
    if (matched.status === "similar") return { kind: "pending", reason: "similar_driver" };
    const personId = matched.status === "unique" ? matched.personId : null;
    const phones = phoneConflicts(people, intake.messageText, personId);
    if (phones.length > 0) return { kind: "pending", reason: "ambiguous_driver" };
    drivers.push({ personId, driverName: personId ? null : name });
  }
  return { kind: "ready", drivers };
}

async function applyCommands(
  deps: SlackDeps,
  intake: SlackIntake,
  replies: SlackReply[],
  recruiters: Recruiter[],
  now: string,
) {
  const ordered = [...replies].sort((left, right) => (left.ts < right.ts ? -1 : 1));
  for (const reply of ordered) {
    if (!reply.userId) continue;
    const command = parseSlackCommand(reply.text);
    if (!command || intake.appliedCommandTs.includes(reply.ts)) continue;
    const author = deps.repo.findIdentity(intake.teamId, reply.userId);
    const authorIsActive =
      author?.disposition === "recruiter" &&
      recruiters.some((recruiter) => recruiter.id === author.recruiterId && recruiter.is_active);
    if (!authorIsActive) {
      deps.repo.ensureUnmapped(intake.teamId, reply.userId, now);
      continue;
    }

    if (command.kind === "ignore") {
      if (intake.status === "processed") {
        intake.editNote = "Ignore was requested after the record was written. The statistical record was kept.";
      } else {
        intake.status = "ignored";
        intake.reason = "ignored_by_recruiter";
      }
      intake.appliedCommandTs.push(reply.ts);
      continue;
    }

    if (
      (command.kind === "confirm_recruiter" || command.kind === "correct_recruiter") &&
      intake.status !== "processed"
    ) {
      const recruiterId = activeRecruiterId(deps, intake.teamId, command.slackUserId, recruiters, now);
      if (!recruiterId) continue;
      intake.confirmedRecruiterId = recruiterId;
      intake.confirmedBySlackUserId = reply.userId;
      intake.appliedCommandTs.push(reply.ts);
      continue;
    }

    if ((command.kind === "confirm_driver" || command.kind === "correct_driver") && intake.status !== "processed") {
      const name = parseConfirmedDriverName(command.rawName);
      if (!name) continue;
      intake.confirmedDriverName = name;
      intake.confirmedPersonId = null;
      intake.confirmedBySlackUserId = reply.userId;
      intake.appliedCommandTs.push(reply.ts);
      continue;
    }

    if (command.kind === "confirm_date" && intake.status !== "processed") {
      intake.confirmedReportingDate = command.date;
      intake.appliedCommandTs.push(reply.ts);
      continue;
    }

    if (intake.status !== "processed" || !intake.driverRecordId || intake.outcome === "same_record_return") {
      intake.reason = "correction_refused";
      intake.appliedCommandTs.push(reply.ts);
      continue;
    }

    try {
      if (command.kind === "correct_recruiter") {
        const recruiterId = activeRecruiterId(deps, intake.teamId, command.slackUserId, recruiters, now);
        if (!recruiterId) {
          intake.reason = "correction_refused";
          intake.appliedCommandTs.push(reply.ts);
          continue;
        }
        const fromId = intake.recruiterId;
        await deps.db.correctUnhiredArrival({ record_id: intake.driverRecordId, recruiter_id: recruiterId });
        intake.recruiterId = recruiterId;
        intake.corrections.push({ at: now, bySlackUserId: reply.userId, field: "recruiter", fromId, toId: recruiterId });
        intake.reason = "correction_applied";
      } else if (command.kind === "correct_driver") {
        const name = parseConfirmedDriverName(command.rawName);
        const people = await deps.db.listPeople();
        const matched = name ? matchDriverPeople(people, name) : null;
        if (!matched || matched.status !== "unique") {
          intake.reason = "correction_refused";
          intake.appliedCommandTs.push(reply.ts);
          continue;
        }
        const fromId = intake.personId;
        await deps.db.correctUnhiredArrival({ record_id: intake.driverRecordId, person_id: matched.personId });
        intake.personId = matched.personId;
        intake.corrections.push({
          at: now,
          bySlackUserId: reply.userId,
          field: "person",
          fromId,
          toId: matched.personId,
        });
        intake.reason = "correction_applied";
      }
      intake.appliedCommandTs.push(reply.ts);
    } catch {
      intake.reason = "correction_refused";
      intake.appliedCommandTs.push(reply.ts);
    }
  }
}

function activeRecruiterId(
  deps: SlackDeps,
  teamId: string,
  slackUserId: string,
  recruiters: Recruiter[],
  now: string,
): string | null {
  deps.repo.ensureUnmapped(teamId, slackUserId, now);
  const identity = deps.repo.findIdentity(teamId, slackUserId);
  if (!identity || identity.disposition !== "recruiter" || !identity.recruiterId) return null;
  const recruiter = recruiters.find((row) => row.id === identity.recruiterId);
  return recruiter?.is_active ? recruiter.id : null;
}

function replyFromMessage(intake: SlackIntake, message: NormalizedSlackMessage): SlackReply {
  return {
    teamId: intake.teamId,
    channelId: intake.channelId,
    ts: message.ts,
    threadTs: intake.parentTs,
    userId: message.userId,
    botId: message.botId,
    text: enrichSlackText(message.text, message.blocks),
    mentionUserIds: mentionsOn(message),
  };
}

function isCommandOrEmpty(message: NormalizedSlackMessage): boolean {
  return message.text.trim().length === 0;
}

function statusForReason(reason: string): SlackProcessingStatus {
  if (reason === "no_recruiter" || reason === "unknown_slack_user") return "pending_attribution";
  if (reason === "unrecognized_driver" || reason === "ambiguous_driver" || reason === "similar_driver") {
    return "pending_driver_match";
  }
  return "pending_review";
}

function unique(values: string[]): string[] {
  return [...values.filter((value, index) => values.indexOf(value) === index)];
}
