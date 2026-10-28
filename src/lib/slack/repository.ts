import type {
  SlackIdentity,
  SlackIdentityDisposition,
  SlackIntake,
  SlackReceipt,
  SlackReply,
} from "@/lib/slack/types";

export type SlackRepository = {
  findReceipt(eventId: string): SlackReceipt | null;
  insertReceipt(eventId: string): SlackReceipt;
  finishReceipt(eventId: string, intakeId: string | null): void;
  findIntakeByParent(teamId: string, channelId: string, parentTs: string): SlackIntake | null;
  getIntake(id: string): SlackIntake | null;
  insertIntake(input: {
    teamId: string;
    channelId: string;
    parentTs: string;
    authorUserId: string | null;
    messageText: string;
    mentionUserIds: string[];
    eventId: string;
    now: string;
  }): SlackIntake;
  saveIntake(intake: SlackIntake): void;
  listIntakes(): SlackIntake[];
  upsertReply(reply: SlackReply): void;
  listReplies(teamId: string, channelId: string, threadTs: string): SlackReply[];
  removeReply(teamId: string, channelId: string, ts: string): void;
  findIdentity(teamId: string, slackUserId: string): SlackIdentity | null;
  listIdentities(): SlackIdentity[];
  ensureUnmapped(teamId: string, slackUserId: string, now: string): SlackIdentity;
  mapIdentity(input: {
    teamId: string;
    slackUserId: string;
    disposition: Exclude<SlackIdentityDisposition, "unmapped">;
    recruiterId: string | null;
    now: string;
  }): SlackIdentity;
};

export function dedupeKey(teamId: string, channelId: string, parentTs: string): string {
  return `${teamId}:${channelId}:${parentTs}`;
}

export type SlackMemory = {
  receipts: SlackReceipt[];
  intakes: SlackIntake[];
  replies: SlackReply[];
  identities: SlackIdentity[];
};

const slackGlobal = globalThis as typeof globalThis & {
  __slackRepository?: SlackRepository;
  __slackMemory?: SlackMemory;
};

function slackMemory(): SlackMemory {
  if (!slackGlobal.__slackMemory) {
    slackGlobal.__slackMemory = { receipts: [], intakes: [], replies: [], identities: [] };
  }
  return slackGlobal.__slackMemory;
}

export function readSlackMemory(): SlackMemory {
  const memory = slackMemory();
  return {
    receipts: [...memory.receipts],
    intakes: [...memory.intakes],
    replies: [...memory.replies],
    identities: [...memory.identities],
  };
}

export function replaceSlackMemory(next: SlackMemory) {
  const memory = slackMemory();
  memory.receipts.splice(0, memory.receipts.length, ...next.receipts);
  memory.intakes.splice(0, memory.intakes.length, ...next.intakes);
  memory.replies.splice(0, memory.replies.length, ...next.replies);
  memory.identities.splice(0, memory.identities.length, ...next.identities);
}

export function createSlackRepository(shared: SlackMemory | null = null): SlackRepository {
  const receipts = shared?.receipts ?? [];
  const intakes = shared?.intakes ?? [];
  const replies = shared?.replies ?? [];
  const identities = shared?.identities ?? [];

  function blankIntake(input: {
    teamId: string;
    channelId: string;
    parentTs: string;
    authorUserId: string | null;
    messageText: string;
    mentionUserIds: string[];
    eventId: string;
    now: string;
  }): SlackIntake {
    return {
      id: crypto.randomUUID(),
      dedupeKey: dedupeKey(input.teamId, input.channelId, input.parentTs),
      eventIds: [input.eventId],
      teamId: input.teamId,
      channelId: input.channelId,
      parentTs: input.parentTs,
      authorUserId: input.authorUserId,
      messageText: input.messageText,
      mentionUserIds: input.mentionUserIds,
      status: "pending_attribution",
      reason: null,
      error: null,
      recruiterId: null,
      suggestedRecruiterId: null,
      personId: null,
      driverRecordId: null,
      reportingDate: null,
      outcome: null,
      evidenceUserIds: [],
      confirmedRecruiterId: null,
      confirmedBySlackUserId: null,
      confirmedPersonId: null,
      confirmedDriverName: null,
      confirmedReportingDate: null,
      appliedCommandTs: [],
      corrections: [],
      feedbackKey: null,
      feedbackError: null,
      threadFetchedAt: null,
      editNote: null,
      createdAt: input.now,
      updatedAt: input.now,
      processedAt: null,
    };
  }

  return {
    findReceipt(eventId) {
      return receipts.find((receipt) => receipt.eventId === eventId) ?? null;
    },
    insertReceipt(eventId) {
      const existing = receipts.find((receipt) => receipt.eventId === eventId);
      if (existing) return existing;
      const receipt: SlackReceipt = { eventId, status: "processing", intakeId: null };
      receipts.push(receipt);
      return receipt;
    },
    finishReceipt(eventId, intakeId) {
      const receipt = receipts.find((row) => row.eventId === eventId);
      if (!receipt) return;
      receipt.status = "done";
      receipt.intakeId = intakeId;
    },
    findIntakeByParent(teamId, channelId, parentTs) {
      const key = dedupeKey(teamId, channelId, parentTs);
      return intakes.find((intake) => intake.dedupeKey === key) ?? null;
    },
    getIntake(id) {
      return intakes.find((intake) => intake.id === id) ?? null;
    },
    insertIntake(input) {
      const key = dedupeKey(input.teamId, input.channelId, input.parentTs);
      const existing = intakes.find((intake) => intake.dedupeKey === key);
      if (existing) {
        if (!existing.eventIds.includes(input.eventId)) existing.eventIds.push(input.eventId);
        return existing;
      }
      const intake = blankIntake(input);
      intakes.push(intake);
      return intake;
    },
    saveIntake(intake) {
      const index = intakes.findIndex((row) => row.id === intake.id);
      if (index === -1) intakes.push(intake);
      else intakes[index] = intake;
    },
    listIntakes() {
      return [...intakes];
    },
    upsertReply(reply) {
      const index = replies.findIndex(
        (row) => row.teamId === reply.teamId && row.channelId === reply.channelId && row.ts === reply.ts,
      );
      if (index === -1) replies.push(reply);
      else replies[index] = reply;
    },
    listReplies(teamId, channelId, threadTs) {
      return replies.filter((reply) => reply.teamId === teamId && reply.channelId === channelId && reply.threadTs === threadTs);
    },
    removeReply(teamId, channelId, ts) {
      const index = replies.findIndex((reply) => reply.teamId === teamId && reply.channelId === channelId && reply.ts === ts);
      if (index >= 0) replies.splice(index, 1);
    },
    findIdentity(teamId, slackUserId) {
      return identities.find((identity) => identity.teamId === teamId && identity.slackUserId === slackUserId) ?? null;
    },
    listIdentities() {
      return [...identities];
    },
    ensureUnmapped(teamId, slackUserId, now) {
      const existing = identities.find((identity) => identity.teamId === teamId && identity.slackUserId === slackUserId);
      if (existing) return existing;
      const identity: SlackIdentity = {
        id: crypto.randomUUID(),
        teamId,
        slackUserId,
        disposition: "unmapped",
        recruiterId: null,
        priorRecruiterIds: [],
        createdAt: now,
        updatedAt: now,
      };
      identities.push(identity);
      return identity;
    },
    mapIdentity(input) {
      if (input.disposition === "recruiter" && !input.recruiterId) {
        throw new Error("recruiter mapping requires a recruiter");
      }
      const recruiterId = input.disposition === "recruiter" ? input.recruiterId : null;
      const existing = identities.find((identity) => identity.teamId === input.teamId && identity.slackUserId === input.slackUserId);
      if (!existing) {
        const identity: SlackIdentity = {
          id: crypto.randomUUID(),
          teamId: input.teamId,
          slackUserId: input.slackUserId,
          disposition: input.disposition,
          recruiterId,
          priorRecruiterIds: [],
          createdAt: input.now,
          updatedAt: input.now,
        };
        identities.push(identity);
        return identity;
      }
      if (existing.recruiterId && existing.recruiterId !== recruiterId) {
        existing.priorRecruiterIds = [...existing.priorRecruiterIds, existing.recruiterId];
      }
      existing.disposition = input.disposition;
      existing.recruiterId = recruiterId;
      existing.updatedAt = input.now;
      return existing;
    },
  };
}

export function getSlackRepository(): SlackRepository {
  const memory = slackMemory();
  if (!slackGlobal.__slackRepository) {
    slackGlobal.__slackRepository = createSlackRepository(memory);
  }
  return slackGlobal.__slackRepository;
}

export function resetSlackRepositoryForTests() {
  delete slackGlobal.__slackRepository;
  delete slackGlobal.__slackMemory;
}
