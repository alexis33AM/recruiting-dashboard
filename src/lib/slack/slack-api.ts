import { normalizeSlackMessage } from "@/lib/slack/parse-event";
import type { NormalizedSlackMessage, SlackDirectoryUser } from "@/lib/slack/types";

export async function postSlackThreadMessage(
  token: string,
  input: { channel: string; threadTs: string; text: string },
): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch("https://slack.com/api/chat.postMessage", {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      channel: input.channel,
      thread_ts: input.threadTs,
      text: input.text,
    }),
    signal: AbortSignal.timeout(2500),
  });
  if (response.status === 429) return { ok: false, error: "rate_limited" };
  const body = (await response.json()) as { ok?: boolean; error?: string };
  return { ok: body.ok === true, error: body.error };
}

export async function fetchSlackThreadReplies(
  token: string,
  input: { channel: string; threadTs: string },
): Promise<{ ok: true; messages: NormalizedSlackMessage[] } | { ok: false; error: string }> {
  const messages: NormalizedSlackMessage[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 5; page += 1) {
    const url = new URL("https://slack.com/api/conversations.replies");
    url.searchParams.set("channel", input.channel);
    url.searchParams.set("ts", input.threadTs);
    url.searchParams.set("limit", "200");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(2500),
    });
    if (response.status === 429) return { ok: false, error: "rate_limited" };
    const body = (await response.json()) as {
      ok?: boolean;
      error?: string;
      messages?: unknown[];
      has_more?: boolean;
      response_metadata?: { next_cursor?: string };
    };
    if (body.ok !== true) return { ok: false, error: body.error ?? "thread_history_unavailable" };
    for (const item of body.messages ?? []) {
      const message = normalizeSlackMessage(item, input.channel, null);
      if (message) messages.push(message);
    }
    cursor = body.response_metadata?.next_cursor || undefined;
    if (!body.has_more || !cursor) return { ok: true, messages };
  }
  return { ok: false, error: "thread_truncated" };
}

export async function listSlackUsers(
  token: string,
): Promise<{ ok: true; users: SlackDirectoryUser[] } | { ok: false; error: string }> {
  const users: SlackDirectoryUser[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < 20; page += 1) {
    const url = new URL("https://slack.com/api/users.list");
    url.searchParams.set("limit", "200");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429) return { ok: false, error: "rate_limited" };
    const body = (await response.json()) as {
      ok?: boolean;
      error?: string;
      members?: {
        id?: string;
        deleted?: boolean;
        is_bot?: boolean;
        name?: string;
        real_name?: string;
        profile?: { display_name?: string; real_name?: string };
      }[];
      response_metadata?: { next_cursor?: string };
    };
    if (body.ok !== true) return { ok: false, error: body.error ?? "users_unavailable" };
    for (const member of body.members ?? []) {
      if (!member.id || member.deleted || member.is_bot || member.id === "USLACKBOT") continue;
      const names = [member.profile?.display_name, member.profile?.real_name, member.real_name, member.name].filter(
        (name): name is string => Boolean(name && name.trim()),
      );
      users.push({ id: member.id, names: [...new Set(names)] });
    }
    cursor = body.response_metadata?.next_cursor || undefined;
    if (!cursor) return { ok: true, users };
  }
  return { ok: true, users };
}
