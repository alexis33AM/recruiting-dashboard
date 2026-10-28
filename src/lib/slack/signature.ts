import { createHmac, timingSafeEqual } from "node:crypto";

export const SLACK_SIGNATURE_MAX_SKEW_SECONDS = 60 * 5;

export type SlackSignatureFailure = "missing_signature" | "invalid_signature" | "stale_timestamp";

export function slackSignatureBaseString(timestamp: string, rawBody: string): string {
  return `v0:${timestamp}:${rawBody}`;
}

export function signSlackRequest(signingSecret: string, timestamp: string, rawBody: string): string {
  const hex = createHmac("sha256", signingSecret)
    .update(slackSignatureBaseString(timestamp, rawBody))
    .digest("hex");
  return `v0=${hex}`;
}

export function verifySlackSignature(input: {
  signingSecret: string;
  rawBody: string;
  timestamp: string | null;
  signature: string | null;
  nowMs: number;
}): { ok: true } | { ok: false; reason: SlackSignatureFailure } {
  if (!input.signingSecret || !input.timestamp || !input.signature) {
    return { ok: false, reason: "missing_signature" };
  }
  if (!/^\d+$/.test(input.timestamp)) {
    return { ok: false, reason: "invalid_signature" };
  }
  const timestampSeconds = Number(input.timestamp);
  const nowSeconds = Math.floor(input.nowMs / 1000);
  if (!Number.isFinite(timestampSeconds) || Math.abs(nowSeconds - timestampSeconds) > SLACK_SIGNATURE_MAX_SKEW_SECONDS) {
    return { ok: false, reason: "stale_timestamp" };
  }
  const expected = signSlackRequest(input.signingSecret, input.timestamp, input.rawBody);
  const left = Buffer.from(expected);
  const right = Buffer.from(input.signature);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return { ok: false, reason: "invalid_signature" };
  }
  return { ok: true };
}
