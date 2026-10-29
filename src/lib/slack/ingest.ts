import { evaluateIntake, publishIntakeFeedback, type SlackDeps } from "@/lib/slack/evaluate";
import { enrichSlackText } from "@/lib/slack/mentions";
import { isBotMessage, isThreadReply, mentionsOn, messageParentTs, parseSlackBody } from "@/lib/slack/parse-event";
import type { NormalizedSlackMessage, SlackIntake, SlackProcessingStatus, SlackReply } from "@/lib/slack/types";

export type IngestResult = {
  statusCode: number;
  duplicate: boolean;
  intakeId: string | null;
  processingStatus: SlackProcessingStatus | null;
};

const chains = new Map<string, Promise<void>>();

export async function ingestSlackCallback(payload: unknown, deps: SlackDeps): Promise<IngestResult> {
  const parsed = parseSlackBody(payload);
  if (parsed.kind === "invalid") {
    return { statusCode: 400, duplicate: false, intakeId: null, processingStatus: null };
  }
  if (parsed.kind !== "message") {
    return { statusCode: 200, duplicate: false, intakeId: null, processingStatus: parsed.kind === "ignore" ? "ignored" : null };
  }
  const message = parsed.message;
  if (parsed.teamId !== deps.runtime.teamId || message.channelId !== deps.runtime.channelId || isBotMessage(message)) {
    return { statusCode: 200, duplicate: false, intakeId: null, processingStatus: "ignored" };
  }

  const parentTs = messageParentTs(message);
  const key = `${parsed.teamId}:${message.channelId}:${parentTs}`;
  return enqueue(key, () =>
    handleMessage(parsed.eventId, parsed.edited, parsed.deleted, message, parentTs, deps),
  );
}

async function handleMessage(
  eventId: string,
  edited: boolean,
  deleted: boolean,
  message: NormalizedSlackMessage,
  parentTs: string,
  deps: SlackDeps,
): Promise<IngestResult> {
  const existingReceipt = deps.repo.findReceipt(eventId);
  if (existingReceipt?.status === "done" || existingReceipt?.status === "processing") {
    const intake = existingReceipt.intakeId ? deps.repo.getIntake(existingReceipt.intakeId) : null;
    if (existingReceipt.status === "done" && intake?.status === "failed") {
      await evaluateIntake(deps, intake);
      await publishIntakeFeedback(deps, intake);
    } else if (existingReceipt.status === "done" && intake) {
      await publishIntakeFeedback(deps, intake);
    }
    return {
      statusCode: 200,
      duplicate: true,
      intakeId: intake?.id ?? existingReceipt.intakeId,
      processingStatus: intake?.status ?? null,
    };
  }

  deps.repo.insertReceipt(eventId);
  let intake: SlackIntake | null = deps.repo.findIntakeByParent(deps.runtime.teamId, message.channelId, parentTs);
  try {
    const now = deps.runtime.now().toISOString();
    if (deleted) {
      intake = applyDelete(deps, intake, message, eventId, now);
    } else if (isThreadReply(message)) {
      deps.repo.upsertReply(replyFrom(deps.runtime.teamId, message, parentTs));
      if (intake) {
        rememberEvent(intake, eventId);
        if (edited && intake.status === "processed") {
          intake.editNote = "A thread reply was edited after processing. The statistical record was not changed.";
        }
      }
    } else if (!intake) {
      intake = deps.repo.insertIntake({
        teamId: deps.runtime.teamId,
        channelId: message.channelId,
        parentTs,
        authorUserId: message.userId,
        messageText: enrichSlackText(message.text, message.blocks),
        mentionUserIds: mentionsOn(message),
        eventId,
        now,
      });
    } else {
      rememberEvent(intake, eventId);
      intake.messageText = enrichSlackText(message.text, message.blocks);
      intake.mentionUserIds = mentionsOn(message);
      if (edited && intake.status === "processed") {
        intake.editNote = "Parent message was edited after processing. The statistical record was not changed.";
      }
      intake.updatedAt = now;
      deps.repo.saveIntake(intake);
    }

    if (intake) {
      await evaluateIntake(deps, intake);
      await publishIntakeFeedback(deps, intake);
    }
    deps.repo.finishReceipt(eventId, intake?.id ?? null);
    return {
      statusCode: 200,
      duplicate: false,
      intakeId: intake?.id ?? null,
      processingStatus: intake?.status ?? null,
    };
  } catch (error) {
    if (intake) {
      intake.status = "failed";
      intake.reason = "database_error";
      intake.error = error instanceof Error ? error.message.slice(0, 300) : "unknown database error";
      intake.updatedAt = deps.runtime.now().toISOString();
      deps.repo.saveIntake(intake);
    }
    deps.repo.finishReceipt(eventId, intake?.id ?? null);
    return {
      statusCode: 200,
      duplicate: false,
      intakeId: intake?.id ?? null,
      processingStatus: intake?.status ?? "failed",
    };
  }
}

function applyDelete(
  deps: SlackDeps,
  intake: SlackIntake | null,
  message: NormalizedSlackMessage,
  eventId: string,
  now: string,
): SlackIntake | null {
  if (isThreadReply(message)) {
    deps.repo.removeReply(deps.runtime.teamId, message.channelId, message.ts);
    if (!intake) return null;
    rememberEvent(intake, eventId);
    if (intake.status === "processed") {
      intake.editNote = "A thread reply was deleted after processing. The statistical record was kept.";
      intake.updatedAt = now;
      deps.repo.saveIntake(intake);
    }
    return intake;
  }
  if (!intake) return null;
  rememberEvent(intake, eventId);
  if (intake.status === "processed") {
    intake.editNote = "Parent message was deleted in Slack. The statistical record was kept.";
  } else {
    intake.status = "ignored";
    intake.reason = "message_deleted";
  }
  intake.updatedAt = now;
  deps.repo.saveIntake(intake);
  return intake;
}

function replyFrom(teamId: string, message: NormalizedSlackMessage, parentTs: string): SlackReply {
  return {
    teamId,
    channelId: message.channelId,
    ts: message.ts,
    threadTs: parentTs,
    userId: message.userId,
    botId: message.botId,
    text: enrichSlackText(message.text, message.blocks),
    mentionUserIds: mentionsOn(message),
  };
}

function rememberEvent(intake: SlackIntake, eventId: string) {
  if (!intake.eventIds.includes(eventId)) intake.eventIds.push(eventId);
}

function enqueue<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const previous = chains.get(key) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(fn);
  chains.set(
    key,
    run.then(
      () => undefined,
      () => undefined,
    ),
  );
  return run;
}
