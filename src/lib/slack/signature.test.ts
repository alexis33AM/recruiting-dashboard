import { describe, expect, it } from "vitest";

import { signSlackRequest, verifySlackSignature } from "@/lib/slack/signature";

const SECRET = "test-signing-secret";
const BODY = '{"type":"url_verification","challenge":"abc"}';
const TIMESTAMP = "1700000000";
const SIGNATURE = "v0=150f3e2597227d90deb3d93af65b6450381ac5c2ff275a89b8daf98c8df38326";

describe("slack signature", () => {
  it("matches Slack's v0 HMAC over the raw body", () => {
    expect(signSlackRequest(SECRET, TIMESTAMP, BODY)).toBe(SIGNATURE);
    expect(
      verifySlackSignature({
        signingSecret: SECRET,
        rawBody: BODY,
        timestamp: TIMESTAMP,
        signature: SIGNATURE,
        nowMs: 1_700_000_000_000,
      }).ok,
    ).toBe(true);
  });

  it("rejects an invalid signature", () => {
    const result = verifySlackSignature({
      signingSecret: SECRET,
      rawBody: BODY,
      timestamp: TIMESTAMP,
      signature: SIGNATURE.replace(/6$/, "7"),
      nowMs: 1_700_000_000_000,
    });
    expect(result).toEqual({ ok: false, reason: "invalid_signature" });
  });

  it("rejects a stale timestamp even when the signature matches", () => {
    const result = verifySlackSignature({
      signingSecret: SECRET,
      rawBody: BODY,
      timestamp: TIMESTAMP,
      signature: SIGNATURE,
      nowMs: 1_700_000_000_000 + 6 * 60 * 1000,
    });
    expect(result).toEqual({ ok: false, reason: "stale_timestamp" });
  });

  it("rejects a missing signature", () => {
    const result = verifySlackSignature({
      signingSecret: SECRET,
      rawBody: BODY,
      timestamp: TIMESTAMP,
      signature: null,
      nowMs: 1_700_000_000_000,
    });
    expect(result).toEqual({ ok: false, reason: "missing_signature" });
  });
});
