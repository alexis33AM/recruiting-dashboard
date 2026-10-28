import { mentionUserIds } from "@/lib/slack/mentions";
import type { NormalizedSlackMessage } from "@/lib/slack/types";

const IGNORED_SUBTYPES = new Set([
  "channel_join",
  "channel_leave",
  "channel_topic",
  "channel_purpose",
  "channel_name",
  "channel_archive",
  "channel_unarchive",
  "pinned_item",
  "unpinned_item",
  "ekm_access_denied",
  "channel_posting_permissions",
  "message_replied",
]);

export type ParsedSlackBody =
  | { kind: "invalid" }
  | { kind: "url_verification"; challenge: string }
  | { kind: "ignore" }
  | {
      kind: "message";
      eventId: string;
      teamId: string;
      edited: boolean;
      deleted: boolean;
      message: NormalizedSlackMessage;
    };

export function parseSlackBody(payload: unknown): ParsedSlackBody {
  if (!isRecord(payload)) return { kind: "invalid" };
  if (payload.type === "url_verification") {
    return typeof payload.challenge === "string" ? { kind: "url_verification", challenge: payload.challenge } : { kind: "invalid" };
  }
  if (payload.type !== "event_callback") return { kind: "ignore" };
  if (typeof payload.event_id !== "string" || typeof payload.team_id !== "string") return { kind: "invalid" };
  if (!isRecord(payload.event) || payload.event.type !== "message") return { kind: "ignore" };

  const event = payload.event;
  const channelId = typeof event.channel === "string" ? event.channel : "";
  if (!channelId) return { kind: "invalid" };
  const subtype = typeof event.subtype === "string" ? event.subtype : null;
  if (subtype && IGNORED_SUBTYPES.has(subtype)) return { kind: "ignore" };

  if (subtype === "message_changed") {
    const message = normalizeSlackMessage(event.message, channelId, "message_changed");
    if (!message) return { kind: "invalid" };
    return { kind: "message", eventId: payload.event_id, teamId: payload.team_id, edited: true, deleted: false, message };
  }
  if (subtype === "message_deleted") {
    const message = normalizeSlackMessage(event.previous_message, channelId, "message_deleted");
    if (!message) return { kind: "invalid" };
    return { kind: "message", eventId: payload.event_id, teamId: payload.team_id, edited: false, deleted: true, message };
  }

  const message = normalizeSlackMessage(event, channelId, subtype);
  if (!message) return { kind: "invalid" };
  return { kind: "message", eventId: payload.event_id, teamId: payload.team_id, edited: false, deleted: false, message };
}

export function normalizeSlackMessage(value: unknown, channelId: string, subtype: string | null): NormalizedSlackMessage | null {
  if (!isRecord(value) || typeof value.ts !== "string" || value.ts.length === 0) return null;
  const text = typeof value.text === "string" ? value.text.slice(0, 8000) : "";
  return {
    channelId,
    userId: typeof value.user === "string" ? value.user : null,
    botId: typeof value.bot_id === "string" ? value.bot_id : null,
    text,
    ts: value.ts,
    threadTs: typeof value.thread_ts === "string" ? value.thread_ts : null,
    subtype,
    blocks: value.blocks,
  };
}

export function isBotMessage(message: Pick<NormalizedSlackMessage, "botId" | "subtype" | "userId">): boolean {
  return Boolean(message.botId) || message.subtype === "bot_message" || message.userId === "USLACKBOT";
}

export function isThreadReply(message: Pick<NormalizedSlackMessage, "ts" | "threadTs">): boolean {
  return Boolean(message.threadTs && message.threadTs !== message.ts);
}

export function messageParentTs(message: Pick<NormalizedSlackMessage, "ts" | "threadTs">): string {
  return isThreadReply(message) && message.threadTs ? message.threadTs : message.ts;
}

export function mentionsOn(message: Pick<NormalizedSlackMessage, "text" | "blocks">): string[] {
  return mentionUserIds(message.text, message.blocks);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
