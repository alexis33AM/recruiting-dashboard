import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST } from "@/app/api/slack/events/route";
import { getLocalRecruitingAccess, resetLocalRecruitingAccessForTests } from "@/lib/recruiting/local-store";
import { createRecruitingService } from "@/lib/recruiting/operations";
import { resetSlackRateLimitForTests } from "@/lib/slack/rate-limit";
import { getSlackRepository, resetSlackRepositoryForTests } from "@/lib/slack/repository";
import { signSlackRequest } from "@/lib/slack/signature";

const SECRET = "test-signing-secret";

function signedRequest(body: string, timestampSeconds = Math.floor(Date.now() / 1000)) {
  const timestamp = String(timestampSeconds);
  return new Request("http://stats.fleetlys.com/api/slack/events", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-slack-request-timestamp": timestamp,
      "x-slack-signature": signSlackRequest(SECRET, timestamp, body),
      "x-slack-retry-num": "1",
    },
    body,
  });
}

describe("slack events route", () => {
  beforeEach(() => {
    vi.stubEnv("SLACK_BOT_TOKEN", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetSlackRateLimitForTests();
    resetSlackRepositoryForTests();
    resetLocalRecruitingAccessForTests();
  });

  it("returns the URL verification challenge only after the signature matches", async () => {
    vi.stubEnv("SLACK_SIGNING_SECRET", SECRET);
    vi.stubEnv("SLACK_TEAM_ID", "TTEAM");
    vi.stubEnv("SLACK_CHANNEL_ID", "CCHANNEL");
    const body = JSON.stringify({ type: "url_verification", challenge: "challenge-token" });
    const response = await POST(signedRequest(body));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ challenge: "challenge-token" });
  });

  it("rejects an invalid signature", async () => {
    vi.stubEnv("SLACK_SIGNING_SECRET", SECRET);
    vi.stubEnv("SLACK_TEAM_ID", "TTEAM");
    vi.stubEnv("SLACK_CHANNEL_ID", "CCHANNEL");
    const body = JSON.stringify({ type: "url_verification", challenge: "nope" });
    const timestamp = String(Math.floor(Date.now() / 1000));
    const response = await POST(
      new Request("http://stats.fleetlys.com/api/slack/events", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-slack-request-timestamp": timestamp,
          "x-slack-signature": "v0=deadbeef",
        },
        body,
      }),
    );
    expect(response.status).toBe(401);
  });

  it("rejects a stale timestamp", async () => {
    vi.stubEnv("SLACK_SIGNING_SECRET", SECRET);
    vi.stubEnv("SLACK_TEAM_ID", "TTEAM");
    vi.stubEnv("SLACK_CHANNEL_ID", "CCHANNEL");
    const body = JSON.stringify({ type: "url_verification", challenge: "late" });
    const response = await POST(signedRequest(body, Math.floor(Date.now() / 1000) - 600));
    expect(response.status).toBe(401);
  });

  it("treats a Slack retry of the same event as a duplicate", async () => {
    vi.stubEnv("SLACK_SIGNING_SECRET", SECRET);
    vi.stubEnv("SLACK_TEAM_ID", "TTEAM");
    vi.stubEnv("SLACK_CHANNEL_ID", "CCHANNEL");
    vi.stubEnv("SLACK_RECORD_POLICY", "auto");
    vi.stubEnv("NEXT_PUBLIC_ORG_TIMEZONE", "UTC");
    const db = getLocalRecruitingAccess();
    const service = createRecruitingService(db);
    const recruiter = await service.createRecruiter({ stage_name: "Cody", real_name: "Cody Cooper", email: null });
    getSlackRepository().mapIdentity({
      teamId: "TTEAM",
      slackUserId: "UCODY",
      disposition: "recruiter",
      recruiterId: recruiter.id,
      now: new Date().toISOString(),
    });
    const body = JSON.stringify({
      type: "event_callback",
      event_id: "EvRoute",
      team_id: "TTEAM",
      event: {
        type: "message",
        channel: "CCHANNEL",
        user: "UPOSTER",
        text: "Jane Doe",
        ts: "1770000000.000100",
        blocks: [
          {
            type: "rich_text",
            elements: [{ type: "rich_text_section", elements: [{ type: "user", user_id: "UCODY" }] }],
          },
        ],
      },
    });
    const first = await POST(signedRequest(body));
    const second = await POST(signedRequest(body));
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    const records = await db.listDriverRecords();
    expect(records).toHaveLength(1);
    expect(records[0]?.hired_on).toBeNull();
    expect(records[0]?.recruiter_id).toBe(recruiter.id);
  });
});
