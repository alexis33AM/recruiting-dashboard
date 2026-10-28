import { readSlackConfig } from "@/lib/slack/config";
import { ingestSlackCallback } from "@/lib/slack/ingest";
import { hydrateSharedState, persistSharedState } from "@/lib/slack/shared-store";
import { parseSlackBody } from "@/lib/slack/parse-event";
import { allowSlackRequest } from "@/lib/slack/rate-limit";
import { createServerSlackDeps } from "@/lib/slack/server-deps";
import { verifySlackSignature } from "@/lib/slack/signature";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const loaded = readSlackConfig();
  if (!loaded.ok) {
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
  const verified = verifySlackSignature({
    signingSecret: loaded.config.signingSecret,
    rawBody,
    timestamp: request.headers.get("x-slack-request-timestamp"),
    signature: request.headers.get("x-slack-signature"),
    nowMs: Date.now(),
  });
  if (!verified.ok) {
    return new Response("unauthorized", { status: 401, headers: { "cache-control": "no-store" } });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody) as unknown;
  } catch {
    return new Response("invalid json", { status: 400, headers: { "cache-control": "no-store" } });
  }

  const teamKey = teamIdOf(payload) ?? "signed";
  if (!allowSlackRequest(teamKey, Date.now())) {
    return new Response("rate limited", {
      status: 429,
      headers: { "cache-control": "no-store", "retry-after": "1" },
    });
  }

  const parsed = parseSlackBody(payload);
  if (parsed.kind === "url_verification") {
    return Response.json({ challenge: parsed.challenge }, { headers: { "cache-control": "no-store" } });
  }

  await hydrateSharedState();
  const result = await ingestSlackCallback(payload, createServerSlackDeps());
  if (result.processingStatus && result.processingStatus !== "ignored") {
    try {
      await persistSharedState();
    } catch (error) {
      console.error("[slack] shared state could not be saved", error instanceof Error ? error.name : "error");
      return Response.json({ ok: false }, { status: 500, headers: { "cache-control": "no-store" } });
    }
  }
  console.info("[slack] accepted", result.processingStatus ?? "none");
  return Response.json(
    { ok: result.statusCode < 400 },
    { status: result.statusCode, headers: { "cache-control": "no-store" } },
  );
}

function teamIdOf(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || !("team_id" in payload)) return null;
  const teamId = (payload as { team_id?: unknown }).team_id;
  return typeof teamId === "string" ? teamId : null;
}
