export const SLACK_PROCESSING_STATUSES = [
  "pending_attribution",
  "pending_driver_match",
  "pending_review",
  "processed",
  "ignored",
  "failed",
] as const;

export type SlackProcessingStatus = (typeof SLACK_PROCESSING_STATUSES)[number];

export type SlackRecordPolicy = "auto" | "hold";

export type SlackOutcome = "arrival" | "same_record_return" | "new_record_return";

export type SlackIdentityDisposition = "unmapped" | "recruiter" | "not_recruiter";

export type SlackCorrection = {
  at: string;
  bySlackUserId: string | null;
  field: "recruiter" | "person";
  fromId: string | null;
  toId: string | null;
};

export type SlackIdentity = {
  id: string;
  teamId: string;
  slackUserId: string;
  disposition: SlackIdentityDisposition;
  recruiterId: string | null;
  priorRecruiterIds: string[];
  createdAt: string;
  updatedAt: string;
};

export type SlackReply = {
  teamId: string;
  channelId: string;
  ts: string;
  threadTs: string;
  userId: string | null;
  botId: string | null;
  text: string;
  mentionUserIds: string[];
};

export type SlackIntake = {
  id: string;
  dedupeKey: string;
  eventIds: string[];
  teamId: string;
  channelId: string;
  parentTs: string;
  authorUserId: string | null;
  messageText: string;
  mentionUserIds: string[];
  status: SlackProcessingStatus;
  reason: string | null;
  error: string | null;
  recruiterId: string | null;
  suggestedRecruiterId: string | null;
  personId: string | null;
  driverRecordId: string | null;
  reportingDate: string | null;
  outcome: SlackOutcome | null;
  evidenceUserIds: string[];
  confirmedRecruiterId: string | null;
  confirmedBySlackUserId: string | null;
  confirmedPersonId: string | null;
  confirmedDriverName: { first: string; last: string } | null;
  confirmedReportingDate: string | null;
  appliedCommandTs: string[];
  corrections: SlackCorrection[];
  feedbackKey: string | null;
  feedbackError: string | null;
  threadFetchedAt: string | null;
  editNote: string | null;
  createdAt: string;
  updatedAt: string;
  processedAt: string | null;
};

export type SlackReceipt = {
  eventId: string;
  status: "processing" | "done";
  intakeId: string | null;
};

export type NormalizedSlackMessage = {
  channelId: string;
  userId: string | null;
  botId: string | null;
  text: string;
  ts: string;
  threadTs: string | null;
  subtype: string | null;
  blocks: unknown;
};

export type SlackRuntime = {
  now: () => Date;
  timeZone: string | null;
  recordPolicy: SlackRecordPolicy;
  teamId: string;
  channelId: string;
  postMessage: (input: { channel: string; threadTs: string; text: string }) => Promise<{ ok: boolean; error?: string }>;
  fetchReplies: (input: { channel: string; threadTs: string }) => Promise<
    { ok: true; messages: NormalizedSlackMessage[] } | { ok: false; error: string }
  >;
  lookupUsers?: () => Promise<{ ok: true; users: SlackDirectoryUser[] } | { ok: false; error: string }>;
};

export type SlackDirectoryUser = {
  id: string;
  names: string[];
};
