import { createRecruitingService } from "@/lib/recruiting/operations";
import { getLocalRecruitingAccess } from "@/lib/recruiting/local-store";
import { getOrganizationTimezone } from "@/lib/config/organization";
import { readSlackConfig } from "@/lib/slack/config";
import type { SlackDeps } from "@/lib/slack/evaluate";
import { getSlackRepository } from "@/lib/slack/repository";
import { fetchSlackThreadReplies, listSlackUsers, postSlackThreadMessage } from "@/lib/slack/slack-api";
import type { SlackRuntime } from "@/lib/slack/types";

export function createServerSlackDeps(): SlackDeps {
  const loaded = readSlackConfig();
  const config = loaded.ok ? loaded.config : null;
  const db = getLocalRecruitingAccess();
  const token = config?.botToken ?? null;
  const runtime: SlackRuntime = {
    now: () => new Date(),
    timeZone: config?.timeZone ?? getOrganizationTimezone(),
    recordPolicy: config?.recordPolicy ?? "hold",
    teamId: config?.teamId ?? "",
    channelId: config?.channelId ?? "",
    postMessage: (input) => postOrSkip(null, input),
    fetchReplies: (input) => fetchOrSkip(token, input),
    lookupUsers: token ? () => listSlackUsers(token) : undefined,
  };
  return {
    db,
    service: createRecruitingService(db),
    repo: getSlackRepository(),
    runtime,
  };
}

async function postOrSkip(
  token: string | null,
  input: { channel: string; threadTs: string; text: string },
): Promise<{ ok: boolean; error?: string }> {
  if (!token) return { ok: false, error: "no_bot_token" };
  try {
    return await postSlackThreadMessage(token, input);
  } catch {
    return { ok: false, error: "post_failed" };
  }
}

async function fetchOrSkip(token: string | null, input: { channel: string; threadTs: string }) {
  if (!token) return { ok: true as const, messages: [] };
  try {
    return await fetchSlackThreadReplies(token, input);
  } catch {
    return { ok: false as const, error: "thread_history_unavailable" };
  }
}
