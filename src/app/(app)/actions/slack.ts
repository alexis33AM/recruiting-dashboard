"use server";

import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";

import { roleHasCapability } from "@/lib/config/auth";
import { toUserFacingError } from "@/lib/recruiting/errors";
import { getLocalRecruitingAccess } from "@/lib/recruiting/local-store";
import { mapSlackUser, resolveSlackIntake } from "@/lib/slack/admin";
import { readSlackConfig } from "@/lib/slack/config";
import { createServerSlackDeps } from "@/lib/slack/server-deps";
import { hydrateSharedState, persistSharedState } from "@/lib/slack/shared-store";
import { assertIpAllowed } from "@/lib/security/request-access";

export type SlackActionState = {
  ok: boolean;
  message?: string;
};

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function fail(error: unknown): SlackActionState {
  unstable_rethrow(error);
  const mapped = toUserFacingError(error);
  return { ok: false, message: mapped.message };
}

async function authorize(): Promise<SlackActionState | null> {
  await assertIpAllowed("slack-admin");
  const role = await getLocalRecruitingAccess().getSessionRole();
  if (!role || !roleHasCapability(role, "manage_settings")) {
    return { ok: false, message: "You are not authorized to perform this operation." };
  }
  return null;
}

function refresh() {
  revalidatePath("/settings");
  revalidatePath("/recruiters");
  revalidatePath("/drivers");
  revalidatePath("/people");
}

export async function mapSlackUserAction(
  _prev: SlackActionState | null,
  formData: FormData,
): Promise<SlackActionState> {
  try {
    const denied = await authorize();
    if (denied) return denied;
    await hydrateSharedState();
    const loaded = readSlackConfig();
    const teamId = formString(formData, "team_id") || (loaded.ok ? loaded.config.teamId : "");
    if (!teamId) {
      return { ok: false, message: "Set SLACK_TEAM_ID before linking a Slack user." };
    }
    const disposition = formString(formData, "disposition") === "not_recruiter" ? "not_recruiter" : "recruiter";
    const result = await mapSlackUser(createServerSlackDeps(), {
      teamId,
      slackUserId: formString(formData, "slack_user_id"),
      disposition,
      recruiterId: disposition === "recruiter" ? formString(formData, "recruiter_id") : null,
    });
    if (!result.ok) return { ok: false, message: result.message };
    await persistSharedState();
    refresh();
    return { ok: true, message: "Slack user linked. Pending events were checked again." };
  } catch (error) {
    return fail(error);
  }
}

export async function resolveSlackIntakeAction(
  _prev: SlackActionState | null,
  formData: FormData,
): Promise<SlackActionState> {
  try {
    const denied = await authorize();
    if (denied) return denied;
    await hydrateSharedState();
    const driverName = [formString(formData, "first_name"), formString(formData, "last_name")].filter(Boolean).join(" ");
    const result = await resolveSlackIntake(createServerSlackDeps(), {
      intakeId: formString(formData, "intake_id"),
      ignore: formString(formData, "intent") === "ignore",
      retry: formString(formData, "intent") === "retry",
      recruiterId: formString(formData, "recruiter_id") || null,
      personId: formString(formData, "person_id") || null,
      driverName: driverName || null,
      reportingDate: formString(formData, "reporting_date") || null,
    });
    if (!result.ok) return { ok: false, message: result.message };
    await persistSharedState();
    refresh();
    return { ok: true, message: "Slack event updated." };
  } catch (error) {
    return fail(error);
  }
}
