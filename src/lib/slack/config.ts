import { getOrganizationTimezone } from "@/lib/config/organization";

import type { SlackRecordPolicy } from "@/lib/slack/types";

export type SlackConfig = {
  signingSecret: string;
  botToken: string | null;
  teamId: string;
  channelId: string;
  recordPolicy: SlackRecordPolicy;
  timeZone: string | null;
};

export function readSlackConfig(env: NodeJS.ProcessEnv = process.env): { ok: true; config: SlackConfig } | { ok: false; missing: string[] } {
  const missing: string[] = [];
  const signingSecret = env.SLACK_SIGNING_SECRET?.trim() ?? "";
  const teamId = env.SLACK_TEAM_ID?.trim() ?? "";
  const channelId = env.SLACK_CHANNEL_ID?.trim() ?? "";
  if (!signingSecret) missing.push("SLACK_SIGNING_SECRET");
  if (!teamId) missing.push("SLACK_TEAM_ID");
  if (!channelId) missing.push("SLACK_CHANNEL_ID");
  if (missing.length > 0) {
    return { ok: false, missing };
  }
  const policy = env.SLACK_RECORD_POLICY?.trim().toLowerCase();
  const recordPolicy: SlackRecordPolicy = policy === "hold" || policy === "auto" ? policy : policy ? "hold" : "auto";
  const botToken = env.SLACK_BOT_TOKEN?.trim() ?? "";
  return {
    ok: true,
    config: {
      signingSecret,
      botToken: botToken.length > 0 ? botToken : null,
      teamId,
      channelId,
      recordPolicy,
      timeZone: getOrganizationTimezone(),
    },
  };
}
