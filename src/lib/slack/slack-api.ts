import { normalizeSlackMessage } from "@/lib/slack/parse-event";
import type { NormalizedSlackMessage } from "@/lib/slack/types";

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
