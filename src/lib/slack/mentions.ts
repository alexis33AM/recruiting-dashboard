const SLACK_USER_ID = /^[UW][A-Z0-9]+$/;
const TEXT_MENTION = /<@([UW][A-Z0-9]+)(?:\|[^>]+)?>/g;

export function isSlackUserId(value: string): boolean {
  return SLACK_USER_ID.test(value);
}

export function mentionLabels(text: string): { userId: string; label: string }[] {
  const labels: { userId: string; label: string }[] = [];
  for (const match of text.matchAll(/<@([UW][A-Z0-9]+)\|([^>]+)>/g)) {
    const userId = match[1];
    const label = match[2]?.trim();
    if (userId && label) labels.push({ userId, label });
  }
  return labels;
}

export function mentionUserIds(text: string, blocks: unknown): string[] {
  const ids = new Set<string>();
  for (const match of text.matchAll(TEXT_MENTION)) {
    const id = match[1];
    if (id) ids.add(id);
  }
  collectBlockUsers(blocks, ids);
  return [...ids];
}

function collectBlockUsers(value: unknown, ids: Set<string>) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) collectBlockUsers(item, ids);
    return;
  }
  const record = value as Record<string, unknown>;
  if (record.type === "user" && typeof record.user_id === "string" && SLACK_USER_ID.test(record.user_id)) {
    ids.add(record.user_id);
  }
  for (const child of Object.values(record)) collectBlockUsers(child, ids);
}
