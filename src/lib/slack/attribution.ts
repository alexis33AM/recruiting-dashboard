import type { SlackIdentity } from "@/lib/slack/types";

export type AttributionDecision =
  | { status: "candidate"; recruiterId: string; reason: "mention" | "reply" | "confirmed" }
  | { status: "pending_attribution"; reason: "no_recruiter" | "unknown_slack_user"; userIds: string[] }
  | {
      status: "pending_review";
      reason: "multiple_recruiters" | "conflicting_evidence" | "inactive_recruiter" | "broken_mapping";
      userIds: string[];
    };

type RecruiterRef = { id: string; is_active: boolean; stage_name?: string; real_name?: string };

export function recruiterForDisplayName(label: string, recruiters: readonly RecruiterRef[]): string | null {
  return recruiterNameMatch(label, recruiters)?.recruiterId ?? null;
}

function recruiterNameMatch(
  label: string,
  recruiters: readonly RecruiterRef[],
): { recruiterId: string; kind: "exact" | "first" } | null {
  const folded = foldName(label);
  if (!folded) return null;
  const exact = recruiters.filter((recruiter) => {
    const stage = foldName(recruiter.stage_name ?? "");
    const real = foldName(recruiter.real_name ?? "");
    return folded === stage || folded === real;
  });
  if (exact.length === 1 && exact[0]) return { recruiterId: exact[0].id, kind: "exact" };
  if (exact.length > 1 || folded.includes(" ")) return null;
  const byFirstName = recruiters.filter((recruiter) => {
    const stage = foldName(recruiter.stage_name ?? "").split(" ")[0];
    const real = foldName(recruiter.real_name ?? "").split(" ")[0];
    return folded === stage || folded === real;
  });
  const ids = [...new Set(byFirstName.map((recruiter) => recruiter.id))];
  if (ids.length !== 1 || !ids[0]) return null;
  return { recruiterId: ids[0], kind: "first" };
}

/** Full Slack names win. A unique first name is used only when no full name matched. */
export function directoryRecruiterLinks(
  users: readonly { id: string; names: readonly string[] }[],
  recruiters: readonly RecruiterRef[],
): { slackUserId: string; recruiterId: string }[] {
  const claims = new Map<string, Map<string, "exact" | "first">>();
  for (const user of users) {
    let match: { recruiterId: string; kind: "exact" | "first" } | null = null;
    for (const name of user.names) {
      const found = recruiterNameMatch(name, recruiters);
      if (!found) continue;
      if (!match || (match.kind !== "exact" && found.kind === "exact")) match = found;
      if (match.kind === "exact") break;
    }
    if (!match) continue;
    const ids = claims.get(match.recruiterId) ?? new Map<string, "exact" | "first">();
    ids.set(user.id, match.kind);
    claims.set(match.recruiterId, ids);
  }
  const links: { slackUserId: string; recruiterId: string }[] = [];
  for (const [recruiterId, slackIds] of claims) {
    const exactIds = [...slackIds.entries()].filter(([, kind]) => kind === "exact").map(([id]) => id);
    const chosen = exactIds.length > 0 ? exactIds : slackIds.size === 1 ? [...slackIds.keys()] : [];
    for (const slackUserId of chosen) links.push({ slackUserId, recruiterId });
  }
  return links;
}

function foldName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Full stage or real names written in a message. The tag label counts as the name. */
export function recruitersNamedInText(text: string, recruiters: readonly RecruiterRef[]): string[] {
  const expanded = text.replace(/<@[UW][A-Z0-9]+\|([^>]+)>/g, " $1 ");
  const plain = ` ${foldName(expanded.replace(/<[^>\n]+>/g, " "))} `;
  const candidates = recruiters
    .flatMap((recruiter) =>
      [recruiter.stage_name, recruiter.real_name]
        .filter((name): name is string => Boolean(name && name.trim()))
        .map((name) => ({ id: recruiter.id, name: foldName(name) })),
    )
    .filter((row) => row.name.includes(" "))
    .sort((left, right) => right.name.length - left.name.length);
  const found = new Set<string>();
  let remaining = plain;
  for (const candidate of candidates) {
    const needle = ` ${candidate.name} `;
    if (!remaining.includes(needle)) continue;
    found.add(candidate.id);
    remaining = remaining.split(needle).join(" ");
  }
  return [...found];
}

export function decideAttribution(input: {
  mentionUserIds: readonly string[];
  replyUserIds: readonly string[];
  authorUserIds?: readonly string[];
  identities: readonly SlackIdentity[];
  recruiters: readonly RecruiterRef[];
  confirmedRecruiterId: string | null;
}): AttributionDecision {
  if (input.confirmedRecruiterId) {
    const recruiter = input.recruiters.find((row) => row.id === input.confirmedRecruiterId);
    if (!recruiter) {
      return { status: "pending_review", reason: "broken_mapping", userIds: [] };
    }
    if (!recruiter.is_active) {
      return { status: "pending_review", reason: "inactive_recruiter", userIds: [] };
    }
    return { status: "candidate", recruiterId: recruiter.id, reason: "confirmed" };
  }

  const mentions = unique(input.mentionUserIds);
  const replies = unique(input.replyUserIds);
  const broken = unique([...mentions, ...replies]).filter((userId) => classify(userId, input).kind === "broken");
  if (broken.length > 0) {
    return { status: "pending_review", reason: "broken_mapping", userIds: broken };
  }

  const mentioned = recruiterIds(mentions, input);
  const replied = recruiterIds(replies, input);
  const unmappedMentions = mentions.filter((userId) => classify(userId, input).kind === "unmapped");
  if (mentioned.ids.length > 1 || replied.ids.length > 1) {
    return { status: "pending_review", reason: "multiple_recruiters", userIds: unique([...mentions, ...replies]) };
  }
  if (mentioned.ids.length === 1 && replied.ids.length === 1 && mentioned.ids[0] !== replied.ids[0]) {
    return { status: "pending_review", reason: "conflicting_evidence", userIds: unique([...mentions, ...replies]) };
  }
  if (mentioned.ids.length === 1) {
    if (mentioned.inactive) {
      return { status: "pending_review", reason: "inactive_recruiter", userIds: mentions };
    }
    return { status: "candidate", recruiterId: mentioned.ids[0] ?? "", reason: "mention" };
  }

  if (unmappedMentions.length > 0) {
    return { status: "pending_attribution", reason: "unknown_slack_user", userIds: unmappedMentions };
  }

  const authors = recruiterIds(input.authorUserIds ?? [], input);
  const senders = unique([...replied.ids, ...authors.ids]);
  if (senders.length > 1) {
    return { status: "pending_review", reason: "multiple_recruiters", userIds: unique([...replies, ...(input.authorUserIds ?? [])]) };
  }
  if (senders.length === 1) {
    if (authors.inactive || replied.inactive) {
      return { status: "pending_review", reason: "inactive_recruiter", userIds: unique([...replies, ...(input.authorUserIds ?? [])]) };
    }
    return { status: "candidate", recruiterId: senders[0] ?? "", reason: "reply" };
  }

  const unmappedReplies = replies.filter((userId) => classify(userId, input).kind === "unmapped");
  if (unmappedReplies.length > 0) {
    return { status: "pending_attribution", reason: "unknown_slack_user", userIds: unmappedReplies };
  }
  return { status: "pending_attribution", reason: "no_recruiter", userIds: [] };
}

function recruiterIds(userIds: readonly string[], input: { identities: readonly SlackIdentity[]; recruiters: readonly RecruiterRef[] }) {
  const ids: string[] = [];
  let inactive = false;
  for (const userId of userIds) {
    const classified = classify(userId, input);
    if (classified.kind === "active" || classified.kind === "inactive") {
      if (!ids.includes(classified.recruiterId)) ids.push(classified.recruiterId);
      if (classified.kind === "inactive") inactive = true;
    }
  }
  return { ids, inactive };
}

function classify(
  userId: string,
  input: { identities: readonly SlackIdentity[]; recruiters: readonly RecruiterRef[] },
): { kind: "active"; recruiterId: string } | { kind: "inactive"; recruiterId: string } | { kind: "unmapped" } | { kind: "not_recruiter" } | { kind: "broken" } {
  const identity = input.identities.find((row) => row.slackUserId === userId);
  if (!identity || identity.disposition === "unmapped") return { kind: "unmapped" };
  if (identity.disposition === "not_recruiter") return { kind: "not_recruiter" };
  if (!identity.recruiterId) return { kind: "broken" };
  const recruiter = input.recruiters.find((row) => row.id === identity.recruiterId);
  if (!recruiter) return { kind: "broken" };
  if (!recruiter.is_active) return { kind: "inactive", recruiterId: recruiter.id };
  return { kind: "active", recruiterId: recruiter.id };
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}
