import { get, put } from "@vercel/blob";

import { getLocalRecruitingAccess } from "@/lib/recruiting/local-store";
import type { DriverRecord, DrugTestFirstLoadBonus, EmploymentEpisode, Person, Recruiter } from "@/lib/recruiting/types";
import { readSlackMemory, replaceSlackMemory, type SlackMemory } from "@/lib/slack/repository";
import type { SlackIdentity, SlackIntake, SlackReceipt, SlackReply } from "@/lib/slack/types";

const BLOB_PATH = "slack/state.json";

type RecruitingMemory = {
  people: Person[];
  recruiters: Recruiter[];
  records: DriverRecord[];
  episodes: EmploymentEpisode[];
  milestones: DrugTestFirstLoadBonus[];
};

type SharedSnapshot = {
  slack: SlackMemory;
  recruiting: RecruitingMemory;
};

function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN?.trim());
}

function stamp(row: { updated_at?: string; created_at?: string }): string {
  return row.updated_at ?? row.created_at ?? "";
}

function touched(row: { updated_at?: string; created_at?: string }): boolean {
  return Boolean(row.updated_at && row.created_at && row.updated_at !== row.created_at);
}

function mergeRows<T extends { id: string; updated_at?: string; created_at?: string }>(local: T[], remote: T[]): T[] {
  const merged = new Map<string, T>();
  for (const row of remote) merged.set(row.id, row);
  for (const row of local) {
    const previous = merged.get(row.id);
    if (!previous) {
      merged.set(row.id, row);
      continue;
    }
    const localTouched = touched(row);
    const previousTouched = touched(previous);
    if (localTouched !== previousTouched) {
      merged.set(row.id, localTouched ? row : previous);
      continue;
    }
    if (stamp(row) >= stamp(previous)) merged.set(row.id, row);
  }
  return [...merged.values()];
}

function mergeIntakes(local: SlackIntake[], remote: SlackIntake[]): SlackIntake[] {
  const merged = new Map<string, SlackIntake>();
  for (const row of remote) merged.set(row.dedupeKey, row);
  for (const row of local) {
    const previous = merged.get(row.dedupeKey);
    if (!previous || row.updatedAt >= previous.updatedAt) {
      merged.set(row.dedupeKey, {
        ...row,
        eventIds: [...new Set([...(previous?.eventIds ?? []), ...row.eventIds])],
      });
    } else {
      merged.set(row.dedupeKey, {
        ...previous,
        eventIds: [...new Set([...previous.eventIds, ...row.eventIds])],
      });
    }
  }
  return [...merged.values()];
}

function mergeSlack(local: SlackMemory, remote: SlackMemory): SlackMemory {
  const receipts = new Map<string, SlackReceipt>();
  for (const row of remote.receipts) receipts.set(row.eventId, row);
  for (const row of local.receipts) {
    const previous = receipts.get(row.eventId);
    if (!previous || row.status === "done") receipts.set(row.eventId, row);
  }
  const replies = new Map<string, SlackReply>();
  for (const row of remote.replies) replies.set(`${row.teamId}:${row.channelId}:${row.ts}`, row);
  for (const row of local.replies) replies.set(`${row.teamId}:${row.channelId}:${row.ts}`, row);
  const identities = new Map<string, SlackIdentity>();
  for (const row of remote.identities) identities.set(`${row.teamId}:${row.slackUserId}`, row);
  for (const row of local.identities) {
    const key = `${row.teamId}:${row.slackUserId}`;
    const previous = identities.get(key);
    if (!previous || row.updatedAt >= previous.updatedAt) identities.set(key, row);
  }
  return {
    receipts: [...receipts.values()],
    intakes: mergeIntakes(local.intakes, remote.intakes),
    replies: [...replies.values()],
    identities: [...identities.values()],
  };
}

function isSlackMemory(value: unknown): value is SlackMemory {
  if (!value || typeof value !== "object") return false;
  const row = value as SlackMemory;
  return Array.isArray(row.receipts) && Array.isArray(row.intakes) && Array.isArray(row.replies) && Array.isArray(row.identities);
}

function isRecruitingMemory(value: unknown): value is RecruitingMemory {
  if (!value || typeof value !== "object") return false;
  const row = value as RecruitingMemory;
  return (
    Array.isArray(row.people) &&
    Array.isArray(row.recruiters) &&
    Array.isArray(row.records) &&
    Array.isArray(row.episodes) &&
    Array.isArray(row.milestones)
  );
}

function isSnapshot(value: unknown): value is SharedSnapshot {
  if (!value || typeof value !== "object") return false;
  const row = value as SharedSnapshot;
  return isSlackMemory(row.slack) && isRecruitingMemory(row.recruiting);
}

function recruitingMemory(): RecruitingMemory {
  const access = getLocalRecruitingAccess();
  return {
    people: [...access.people],
    recruiters: [...access.recruiters],
    records: [...access.records],
    episodes: [...access.episodes],
    milestones: [...access.milestones],
  };
}

function replaceRecruitingMemory(next: RecruitingMemory) {
  const access = getLocalRecruitingAccess();
  access.people.splice(0, access.people.length, ...next.people);
  access.recruiters.splice(0, access.recruiters.length, ...next.recruiters);
  access.records.splice(0, access.records.length, ...next.records);
  access.episodes.splice(0, access.episodes.length, ...next.episodes);
  access.milestones.splice(0, access.milestones.length, ...next.milestones);
}

async function readBlob(): Promise<SharedSnapshot | null> {
  const loaded = await get(BLOB_PATH, { access: "private", useCache: false });
  if (!loaded || loaded.statusCode !== 200 || !loaded.stream) return null;
  const text = await new Response(loaded.stream).text();
  const parsed = JSON.parse(text) as unknown;
  return isSnapshot(parsed) ? parsed : null;
}

export async function hydrateSharedState(): Promise<void> {
  if (!blobEnabled()) return;
  try {
    const snapshot = await readBlob();
    if (!snapshot) return;
    replaceSlackMemory(snapshot.slack);
    replaceRecruitingMemory(snapshot.recruiting);
  } catch (error) {
    console.error("[slack] shared state could not be loaded", error instanceof Error ? error.name : "error");
  }
}

export async function persistSharedState(): Promise<void> {
  if (!blobEnabled()) return;
  const remote = await readBlob();
  const slack = remote ? mergeSlack(readSlackMemory(), remote.slack) : readSlackMemory();
  const recruiting = remote
    ? {
        people: mergeRows(recruitingMemory().people, remote.recruiting.people),
        recruiters: mergeRows(recruitingMemory().recruiters, remote.recruiting.recruiters),
        records: mergeRows(recruitingMemory().records, remote.recruiting.records),
        episodes: mergeRows(recruitingMemory().episodes, remote.recruiting.episodes),
        milestones: mergeRows(recruitingMemory().milestones, remote.recruiting.milestones),
      }
    : recruitingMemory();
  replaceSlackMemory(slack);
  replaceRecruitingMemory(recruiting);
  await put(BLOB_PATH, JSON.stringify({ slack, recruiting }), {
    access: "private",
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType: "application/json",
    cacheControlMaxAge: 60,
  });
}
