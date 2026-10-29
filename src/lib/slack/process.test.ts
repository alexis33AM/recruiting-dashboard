import { describe, expect, it } from "vitest";

import type { RecruitingDataAccess } from "@/lib/recruiting/data-access";
import { createMemoryRecruitingAccess } from "@/lib/recruiting/memory-access";
import { createRecruitingService } from "@/lib/recruiting/operations";
import { resolveSlackIntake } from "@/lib/slack/admin";
import type { SlackDeps } from "@/lib/slack/evaluate";
import { ingestSlackCallback } from "@/lib/slack/ingest";
import { createSlackRepository } from "@/lib/slack/repository";
import { calendarDateFromSlackTs } from "@/lib/slack/reporting-date";
import type { SlackRuntime } from "@/lib/slack/types";

const TEAM = "TTEAM";
const CHANNEL = "CCHANNEL";

function tsFor(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return String(Date.UTC(year ?? 2026, (month ?? 1) - 1, day ?? 1, 12, 0, 0) / 1000);
}

function mentionBlocks(userId: string) {
  return [
    {
      type: "rich_text",
      elements: [{ type: "rich_text_section", elements: [{ type: "user", user_id: userId }] }],
    },
  ];
}

function parentEvent(input: {
  eventId: string;
  text: string;
  ts: string;
  user?: string;
  blocks?: unknown;
}) {
  return {
    type: "event_callback",
    event_id: input.eventId,
    team_id: TEAM,
    event: {
      type: "message",
      channel: CHANNEL,
      user: input.user ?? "UPOSTER",
      text: input.text,
      ts: input.ts,
      blocks: input.blocks,
    },
  };
}

function replyEvent(input: { eventId: string; text: string; ts: string; threadTs: string; user: string }) {
  return {
    type: "event_callback",
    event_id: input.eventId,
    team_id: TEAM,
    event: {
      type: "message",
      channel: CHANNEL,
      user: input.user,
      text: input.text,
      ts: input.ts,
      thread_ts: input.threadTs,
    },
  };
}

async function harness(overrides?: Partial<SlackRuntime>) {
  const db = createMemoryRecruitingAccess();
  const service = createRecruitingService(db);
  const repo = createSlackRepository();
  const cody = await service.createRecruiter({ stage_name: "Cody", real_name: "Cody Cooper", email: null });
  const riley = await service.createRecruiter({ stage_name: "Riley", real_name: "Riley Recruiter", email: null });
  const posts: string[] = [];
  const runtime: SlackRuntime = {
    now: () => new Date("2026-04-02T15:00:00.000Z"),
    timeZone: "UTC",
    recordPolicy: "auto",
    teamId: TEAM,
    channelId: CHANNEL,
    postMessage: async ({ text }) => {
      posts.push(text);
      return { ok: true };
    },
    fetchReplies: async () => ({ ok: true, messages: [] }),
    ...overrides,
  };
  const now = runtime.now().toISOString();
  repo.mapIdentity({ teamId: TEAM, slackUserId: "UCODY", disposition: "recruiter", recruiterId: cody.id, now });
  repo.mapIdentity({ teamId: TEAM, slackUserId: "URILEY", disposition: "recruiter", recruiterId: riley.id, now });
  const deps: SlackDeps = { db, service, repo, runtime };
  return {
    db,
    service,
    repo,
    posts,
    runtime,
    deps,
    cody,
    riley,
    ingest: (payload: unknown) => ingestSlackCallback(payload, deps),
  };
}

async function detailOf(db: RecruitingDataAccess, recordId: string, asOf: string) {
  const detail = await db.getDriverRecordDetail(recordId, asOf);
  if (!detail) throw new Error("missing detail");
  return detail;
}

describe("slack recruiting ingestion", () => {
  it("attributes an explicit structured mention and does not hire, pay, activate, or bonus", async () => {
    const { db, ingest, cody, posts } = await harness();
    const ts = tsFor("2026-04-02");
    const result = await ingest(
      parentEvent({
        eventId: "EvMention",
        text: "Jane Doe",
        ts,
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    const record = db.records[0];
    if (!record) throw new Error("missing record");
    expect(record.recruiter_id).toBe(cody.id);
    expect(record.arrived_on).toBe("2026-04-02");
    expect(record.hired_on).toBeNull();
    const detail = await detailOf(db, record.id, "2026-04-02");
    expect(detail.isActive).toBe(false);
    expect(detail.paidOn).toBeNull();
    expect(detail.paidEarnedAsOf).toBe(false);
    expect(detail.drugTestFirstLoad).toBeNull();
    expect(detail.episodes).toHaveLength(0);
    expect(posts[0]).toContain("Recruiter attributed: Cody");
    expect(db.recruiters).toHaveLength(2);
  });

  it("does not treat a display name as a recruiter mention", async () => {
    const { db, ingest } = await harness();
    const result = await ingest(
      parentEvent({ eventId: "EvName", text: "Jane Doe", ts: tsFor("2026-04-02") }),
    );
    expect(result.processingStatus).toBe("pending_attribution");
    expect(db.records).toHaveLength(0);
    expect(db.people).toHaveLength(0);
  });

  it("attributes a single known recruiter reply", async () => {
    const { db, ingest, cody } = await harness();
    const ts = tsFor("2026-04-02");
    const parent = await ingest(parentEvent({ eventId: "EvParent", text: "Jane Doe", ts }));
    expect(parent.processingStatus).toBe("pending_attribution");
    expect(db.records).toHaveLength(0);
    const reply = await ingest(
      replyEvent({ eventId: "EvReply", text: "This one is mine", ts: `${ts}.2`, threadTs: ts, user: "UCODY" }),
    );
    expect(reply.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("does not choose when multiple recruiters reply", async () => {
    const { db, ingest, cody } = await harness();
    const ts = tsFor("2026-04-02");
    await ingest(replyEvent({ eventId: "EvA", text: "I have this", ts: `${ts}.2`, threadTs: ts, user: "UCODY" }));
    await ingest(replyEvent({ eventId: "EvB", text: "No, I do", ts: `${ts}.3`, threadTs: ts, user: "URILEY" }));
    const result = await ingest(parentEvent({ eventId: "EvParent", text: "Jane Doe", ts }));
    expect(result.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("lets the tagged recruiter win when the person who posts is also a recruiter", async () => {
    const { db, ingest, riley } = await harness();
    const ts = tsFor("2026-10-29");
    const posted = await ingest(
      parentEvent({ eventId: "EvAuthor", text: "William Mark, Gary IN", ts, user: "UCODY" }),
    );
    expect(posted.processingStatus).toBe("pending_attribution");
    expect(db.records).toHaveLength(0);
    const tagged = await ingest(
      replyEvent({ eventId: "EvTag", text: "<@URILEY>", ts: `${ts}.2`, threadTs: ts, user: "UCODY" }),
    );
    expect(tagged.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(riley.id);
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("keeps one linked recruiter tag when another tag has no recruiter", async () => {
    const { db, ingest, cody } = await harness();
    const ts = tsFor("2026-04-02");
    const result = await ingest(
      parentEvent({ eventId: "EvTags", text: "Jane Doe <@UCODY> <@UNEWUSER>", ts }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
  });

  it("links every roster name in the Slack directory, including a team leader", async () => {
    const { db, ingest, repo, service, riley } = await harness({
      lookupUsers: async () => ({
        ok: true,
        users: [
          { id: "UZANE", names: ["Zane Smith"] },
          { id: "UEMA", names: ["Ema Ross"] },
          { id: "USTEVE", names: ["Steve"] },
        ],
      }),
    });
    const leader = await service.createRecruiter({ stage_name: "Ema Ross", real_name: "Jelena Sarunac", email: null });
    const steve = await service.createRecruiter({ stage_name: "Steve Stone", real_name: "Ilija Cortic", email: null });
    const zane = await service.createRecruiter({ stage_name: "Zane Smith", real_name: "Esam Ali", email: null });
    const ts = tsFor("2026-10-29");
    const result = await ingest(
      parentEvent({ eventId: "EvDir", text: "Steven Kaufusi, Jacksonville FL <@UZANE>", ts }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(repo.findIdentity(TEAM, "UZANE")?.recruiterId).toBe(zane.id);
    expect(repo.findIdentity(TEAM, "UEMA")?.recruiterId).toBe(leader.id);
    expect(repo.findIdentity(TEAM, "USTEVE")?.recruiterId).toBe(steve.id);
    expect(db.records[0]?.recruiter_id).toBe(zane.id);
    expect(db.records[0]?.hired_on).toBeNull();
    expect(riley.id).not.toBe(zane.id);
  });

  it("keeps the full Slack name when other people share the first name", async () => {
    const { ingest, repo, service } = await harness({
      lookupUsers: async () => ({
        ok: true,
        users: [
          { id: "USTEVEFULL", names: ["Steve Stone"] },
          { id: "USTEVE", names: ["Steve"] },
          { id: "UANOTHER", names: ["Steve"] },
          { id: "UCHRIS1", names: ["Chris Redfield"] },
          { id: "UCHRIS2", names: ["Chris Redfield"] },
        ],
      }),
    });
    const steve = await service.createRecruiter({ stage_name: "Steve Stone", real_name: "Ilija Cortic", email: null });
    const chris = await service.createRecruiter({ stage_name: "Chris Redfield", real_name: "Aleksa Milenkovic", email: null });
    const ts = tsFor("2026-10-29");
    const result = await ingest(parentEvent({ eventId: "EvExact", text: "Jane Doe <@USTEVE>", ts }));
    expect(result.processingStatus).toBe("pending_attribution");
    expect(repo.findIdentity(TEAM, "USTEVEFULL")?.recruiterId).toBe(steve.id);
    expect(repo.findIdentity(TEAM, "USTEVE")?.disposition).not.toBe("recruiter");
    expect(repo.findIdentity(TEAM, "UCHRIS1")?.recruiterId).toBe(chris.id);
    expect(repo.findIdentity(TEAM, "UCHRIS2")?.recruiterId).toBe(chris.id);
  });

  it("counts a recruiter who writes in the thread, not the person who posted the driver", async () => {
    const { db, ingest, cody } = await harness();
    const ts = tsFor("2026-04-02");
    const posted = await ingest(
      parentEvent({ eventId: "EvAuthor", text: "Jane Doe", ts, user: "UCODY" }),
    );
    expect(posted.processingStatus).toBe("pending_attribution");
    expect(db.records).toHaveLength(0);
    const wrote = await ingest(
      replyEvent({ eventId: "EvWrote", text: "Vozac zeli volvo", ts: `${ts}.2`, threadTs: ts, user: "UCODY" }),
    );
    expect(wrote.processingStatus).toBe("processed");
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
    expect(db.records[0]?.hired_on).toBeNull();
    const tagged = await ingest(
      replyEvent({ eventId: "EvTagRiley", text: "<@URILEY>", ts: `${ts}.3`, threadTs: ts, user: "UPOSTER" }),
    );
    expect(tagged.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("assigns the tagged recruiter when a team leader or anyone else tags them", async () => {
    const { db, ingest, cody, riley } = await harness();
    const leaderTs = tsFor("2026-10-29");
    await ingest(parentEvent({ eventId: "EvLeaderParent", text: "Mark Mark, Gary IN", ts: leaderTs, user: "UPOSTER" }));
    const leaderTag = await ingest(
      replyEvent({ eventId: "EvLeaderTag", text: "<@URILEY>", ts: `${leaderTs}.2`, threadTs: leaderTs, user: "UCODY" }),
    );
    expect(leaderTag.processingStatus).toBe("processed");
    expect(db.records[0]?.recruiter_id).toBe(riley.id);

    const yardTs = tsFor("2026-10-30");
    await ingest(parentEvent({ eventId: "EvYardParent", text: "Jane Doe", ts: yardTs, user: "UPOSTER" }));
    const yardTag = await ingest(
      replyEvent({ eventId: "EvYardTag", text: "<@UCODY>", ts: `${yardTs}.2`, threadTs: yardTs, user: "UYARD" }),
    );
    expect(yardTag.processingStatus).toBe("processed");
    expect(db.records[1]?.recruiter_id).toBe(cody.id);
    expect(db.records.every((record) => record.hired_on === null)).toBe(true);
  });

  it("uses the recruiter when a team leader is tagged ahead of them", async () => {
    const { db, ingest, repo, service, runtime, riley } = await harness();
    const hugo = await service.createRecruiter({ stage_name: "Hugo Jensen", real_name: "Ivan Radosavovic", email: null });
    repo.mapIdentity({
      teamId: TEAM,
      slackUserId: "UHUGO",
      disposition: "recruiter",
      recruiterId: hugo.id,
      now: runtime.now().toISOString(),
    });
    const ts = tsFor("2026-10-29");
    await ingest(parentEvent({ eventId: "EvDriver", text: "Mark Mark, Gary IN", ts, user: "UROSS" }));
    const tagged = await ingest(
      replyEvent({ eventId: "EvBoth", text: "<@UHUGO> <@URILEY>", ts: `${ts}.2`, threadTs: ts, user: "UROSS" }),
    );
    expect(tagged.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(riley.id);
    expect(db.records[0]?.hired_on).toBeNull();

    const alone = tsFor("2026-10-30");
    await ingest(parentEvent({ eventId: "EvHugoDriver", text: "Jane Doe", ts: alone, user: "UROSS" }));
    const hugoOnly = await ingest(
      replyEvent({ eventId: "EvHugo", text: "<@UHUGO>", ts: `${alone}.2`, threadTs: alone, user: "UROSS" }),
    );
    expect(hugoOnly.processingStatus).toBe("processed");
    expect(db.records[1]?.recruiter_id).toBe(hugo.id);
  });

  it("keeps the tagged recruiter when another recruiter tags them, even beside a leader and a manager", async () => {
    const { db, ingest, repo, service, runtime } = await harness();
    const now = runtime.now().toISOString();
    const betty = await service.createRecruiter({ stage_name: "Betty Smith", real_name: "Betty Recruiter", email: null });
    const alexis = await service.createRecruiter({ stage_name: "Alexis Murphy", real_name: "Aleksandar Veljkovic", email: null });
    const hugo = await service.createRecruiter({ stage_name: "Hugo Jensen", real_name: "Ivan Radosavovic", email: null });
    const ross = await service.createRecruiter({ stage_name: "Ross Hall", real_name: "Stefan Stancul", email: null });
    for (const [slackUserId, recruiterId] of [
      ["UBETTY", betty.id],
      ["UALEXIS", alexis.id],
      ["UHUGO", hugo.id],
      ["UROSS", ross.id],
    ] as const) {
      repo.mapIdentity({ teamId: TEAM, slackUserId, disposition: "recruiter", recruiterId, now });
    }

    const fast = tsFor("2026-10-29");
    await ingest(parentEvent({ eventId: "EvFastDriver", text: "Mark Mark, Gary IN", ts: fast, user: "UPOSTER" }));
    const fastTag = await ingest(
      replyEvent({ eventId: "EvFastTag", text: "<@UALEXIS>", ts: `${fast}.2`, threadTs: fast, user: "UBETTY" }),
    );
    expect(fastTag.processingStatus).toBe("processed");
    expect(db.records[0]?.recruiter_id).toBe(alexis.id);

    const trio = tsFor("2026-10-30");
    await ingest(parentEvent({ eventId: "EvTrioDriver", text: "Jane Doe", ts: trio, user: "UPOSTER" }));
    const trioTag = await ingest(
      replyEvent({
        eventId: "EvTrioTag",
        text: "<@UHUGO> <@UROSS> <@UALEXIS>",
        ts: `${trio}.2`,
        threadTs: trio,
        user: "UBETTY",
      }),
    );
    expect(trioTag.processingStatus).toBe("processed");
    expect(db.records[1]?.recruiter_id).toBe(alexis.id);
    expect(db.records.every((record) => record.hired_on === null)).toBe(true);
  });

  it("uses a recruiter name in the thread and saves the Slack member on that tag", async () => {
    const { db, ingest, repo, service } = await harness();
    const victor = await service.createRecruiter({
      stage_name: "Victor Evans",
      real_name: "Mateja Solunac",
      email: null,
    });
    const ts = tsFor("2026-10-29");
    await ingest(
      parentEvent({ eventId: "EvDriver", text: "Steven Kaufusi, Jacksonville FL", ts }),
    );
    const result = await ingest(
      replyEvent({
        eventId: "EvTag",
        text: "<@UVIC> Victor Evans",
        ts: `${ts}.2`,
        threadTs: ts,
        user: "UPOSTER",
      }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(repo.findIdentity(TEAM, "UVIC")?.recruiterId).toBe(victor.id);
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(victor.id);
    expect(db.records[0]?.hired_on).toBeNull();
    const people = await db.listPeople();
    expect(people.some((person) => person.first_name === "Steven" && person.last_name === "Kaufusi")).toBe(true);
  });

  it("links a Slack tag whose display name matches one recruiter", async () => {
    const { db, ingest, repo, riley } = await harness();
    const ts = tsFor("2026-04-02");
    const result = await ingest(
      parentEvent({ eventId: "EvLabel", text: "Steven Kaufusi, Jacksonville FL <@UNEW|Riley>", ts }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(repo.findIdentity(TEAM, "UNEW")?.recruiterId).toBe(riley.id);
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(riley.id);
    expect(db.records[0]?.hired_on).toBeNull();
    const people = await db.listPeople();
    expect(people.some((person) => person.first_name === "Steven" && person.last_name === "Kaufusi")).toBe(true);
  });

  it("keeps a tagged recruiter when other people reply without a recruiter link", async () => {
    const { db, ingest, cody } = await harness();
    const ts = tsFor("2026-04-02");
    await ingest(replyEvent({ eventId: "EvTag", text: "<@UCODY>", ts: `${ts}.2`, threadTs: ts, user: "UCHATTER" }));
    await ingest(replyEvent({ eventId: "EvChat", text: "ajde", ts: `${ts}.3`, threadTs: ts, user: "UCHATTER" }));
    const result = await ingest(parentEvent({ eventId: "EvParent", text: "Jane Doe", ts }));
    expect(result.processingStatus).toBe("processed");
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
  });

  it("flags an unknown Slack user and does not create a recruiter", async () => {
    const { db, ingest, repo } = await harness();
    const before = db.recruiters.length;
    const result = await ingest(
      parentEvent({
        eventId: "EvUnknown",
        text: "Jane Doe",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UNEWUSER"),
      }),
    );
    expect(result.processingStatus).toBe("pending_attribution");
    expect(repo.findIdentity(TEAM, "UNEWUSER")?.disposition).toBe("unmapped");
    expect(db.recruiters).toHaveLength(before);
    expect(db.records).toHaveLength(0);
  });

  it("ignores a reply from a Slack user marked as not a recruiter", async () => {
    const { db, ingest, repo, runtime } = await harness();
    repo.mapIdentity({
      teamId: TEAM,
      slackUserId: "UOFFICE",
      disposition: "not_recruiter",
      recruiterId: null,
      now: runtime.now().toISOString(),
    });
    const ts = tsFor("2026-04-02");
    await ingest(replyEvent({ eventId: "EvOps", text: "posted", ts: `${ts}.2`, threadTs: ts, user: "UOFFICE" }));
    const result = await ingest(parentEvent({ eventId: "EvParent", text: "Jane Doe", ts }));
    expect(result.processingStatus).toBe("pending_attribution");
    expect(db.records).toHaveLength(0);
  });

  it("does not create a second record for a duplicate event or an edited parent", async () => {
    const { db, ingest, posts } = await harness();
    const ts = tsFor("2026-04-02");
    const payload = parentEvent({
      eventId: "EvOnce",
      text: "Jane Doe",
      ts,
      blocks: mentionBlocks("UCODY"),
    });
    await ingest(payload);
    const duplicate = await ingest(payload);
    expect(duplicate.duplicate).toBe(true);
    expect(db.records).toHaveLength(1);
    expect(posts).toHaveLength(1);

    const edited = await ingest({
      type: "event_callback",
      event_id: "EvEdit",
      team_id: TEAM,
      event: {
        type: "message",
        subtype: "message_changed",
        channel: CHANNEL,
        ts: `${ts}.9`,
        message: {
          type: "message",
          user: "UPOSTER",
          text: "Jane Doe edited",
          ts,
          blocks: mentionBlocks("UCODY"),
        },
      },
    });
    expect(edited.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.arrived_on).toBe("2026-04-02");
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("holds an unrecognized driver message for review", async () => {
    const { db, ingest, repo } = await harness();
    const result = await ingest(
      parentEvent({
        eventId: "EvFree",
        text: "please review the new driver packet for lane 4",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("pending_driver_match");
    expect(repo.getIntake(result.intakeId ?? "")?.reason).toBe("unrecognized_driver");
    expect(db.people).toHaveLength(0);
    expect(db.records).toHaveLength(0);
  });

  it("does not guess when two people share the driver name", async () => {
    const { db, service, ingest } = await harness();
    await service.createPerson({ first_name: "Jane", last_name: "Doe", phone: null });
    await service.createPerson({ first_name: "Jane", last_name: "Doe", phone: null, confirm_new: true });
    const result = await ingest(
      parentEvent({
        eventId: "EvAmbiguous",
        text: "Jane Doe",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("pending_driver_match");
    expect(db.people).toHaveLength(2);
    expect(db.records).toHaveLength(0);
  });

  it("links an existing person on a confident unique name", async () => {
    const { db, service, ingest } = await harness();
    const created = await service.createPerson({ first_name: "Jane", last_name: "Doe", phone: "555-0199" });
    const result = await ingest(
      parentEvent({
        eventId: "EvExisting",
        text: "Jane Doe",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.people).toHaveLength(1);
    expect(db.records[0]?.person_id).toBe(created.person?.id);
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("reuses the statistical record on a 10-day return and keeps the original recruiter", async () => {
    const { db, service, ingest, cody, riley } = await harness();
    const person = await service.createPerson({ first_name: "Jane", last_name: "Doe", phone: null });
    if (!person.person) throw new Error("person");
    const first = await service.createDriverRecord({
      person_id: person.person.id,
      recruiter_id: cody.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    await service.recordDrugTestFirstLoad({ record_id: first.id, occurred_on: "2026-01-20" });
    await service.endEmployment({ record_id: first.id, ended_on: "2026-02-15" });
    const beforePaid = await detailOf(db, first.id, "2026-03-01");

    const result = await ingest(
      parentEvent({
        eventId: "EvTen",
        text: "Jane Doe",
        ts: tsFor("2026-02-25"),
        blocks: mentionBlocks("URILEY"),
      }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    const detail = await detailOf(db, first.id, "2026-03-01");
    expect(detail.record.hired_on).toBe("2026-01-01");
    expect(detail.record.arrived_on).toBeNull();
    expect(detail.recruiter.id).toBe(cody.id);
    expect(detail.recruiter.id).not.toBe(riley.id);
    expect(detail.paidOn).toBe(beforePaid.paidOn);
    expect(detail.drugTestFirstLoad?.id).toBe(beforePaid.drugTestFirstLoad?.id);
    expect(detail.episodes.some((episode) => episode.started_on === "2026-02-25" && episode.ended_on === null)).toBe(true);
    expect(detail.isActive).toBe(true);
  });

  it("opens a new statistical record when the return gap is greater than 10 days", async () => {
    const { db, service, ingest, cody, riley } = await harness();
    const person = await service.createPerson({ first_name: "Jane", last_name: "Doe", phone: null });
    if (!person.person) throw new Error("person");
    const first = await service.createDriverRecord({
      person_id: person.person.id,
      recruiter_id: cody.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    await service.recordDrugTestFirstLoad({ record_id: first.id, occurred_on: "2026-01-20" });
    await service.endEmployment({ record_id: first.id, ended_on: "2026-02-15" });

    const result = await ingest(
      parentEvent({
        eventId: "EvEleven",
        text: "Jane Doe",
        ts: tsFor("2026-02-26"),
        blocks: mentionBlocks("URILEY"),
      }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(2);
    const created = db.records.find((record) => record.id !== first.id);
    if (!created) throw new Error("missing new record");
    expect(created.recruiter_id).toBe(riley.id);
    expect(created.arrived_on).toBe("2026-02-26");
    expect(created.hired_on).toBeNull();
    const original = await detailOf(db, first.id, "2026-03-01");
    const next = await detailOf(db, created.id, "2026-03-01");
    expect(original.record.hired_on).toBe("2026-01-01");
    expect(original.recruiter.id).toBe(cody.id);
    expect(original.paidOn).toBe("2026-01-31");
    expect(original.drugTestFirstLoad).not.toBeNull();
    expect(next.record.hired_on).toBeNull();
    expect(next.isActive).toBe(false);
    expect(next.paidOn).toBeNull();
    expect(next.drugTestFirstLoad).toBeNull();
    expect(next.episodes).toHaveLength(0);
  });

  it("does not open a return when employment has not ended", async () => {
    const { db, service, ingest, cody } = await harness();
    const person = await service.createPerson({ first_name: "Jane", last_name: "Doe", phone: null });
    if (!person.person) throw new Error("person");
    const first = await service.createDriverRecord({
      person_id: person.person.id,
      recruiter_id: cody.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    const result = await ingest(
      parentEvent({
        eventId: "EvOpen",
        text: "Jane Doe",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("pending_review");
    expect(db.records).toHaveLength(1);
    expect(db.episodes).toHaveLength(1);
    const detail = await detailOf(db, first.id, "2026-04-02");
    expect(detail.record.hired_on).toBe("2026-01-01");
    expect(detail.episodes[0]?.ended_on).toBeNull();
  });

  it("records a database failure and retries the same event once", async () => {
    const world = await harness();
    let fail = true;
    const original = world.db.insertDriverRecord.bind(world.db);
    world.db.insertDriverRecord = async (input) => {
      if (fail) throw new Error("connection reset");
      return original(input);
    };
    const payload = parentEvent({
      eventId: "EvRetry",
      text: "Jane Doe",
      ts: tsFor("2026-04-02"),
      blocks: mentionBlocks("UCODY"),
    });
    const failed = await world.ingest(payload);
    expect(failed.processingStatus).toBe("failed");
    expect(world.db.records).toHaveLength(0);
    expect(world.repo.getIntake(failed.intakeId ?? "")?.error).toContain("connection reset");

    fail = false;
    const retried = await world.ingest(payload);
    expect(retried.duplicate).toBe(true);
    expect(retried.processingStatus).toBe("processed");
    expect(world.db.records).toHaveLength(1);
    expect(world.db.records[0]?.hired_on).toBeNull();
    expect(world.db.milestones).toHaveLength(0);
  });

  it("keeps a Slack link after deactivation and will not attribute a new record to that recruiter", async () => {
    const { db, service, ingest, repo, cody } = await harness();
    const person = await service.createPerson({ first_name: "Old", last_name: "Driver", phone: null });
    if (!person.person) throw new Error("person");
    const historical = await service.createDriverRecord({
      person_id: person.person.id,
      recruiter_id: cody.id,
      arrived_on: "2026-03-01",
      hired_on: null,
      notes: null,
    });
    await service.updateRecruiter(cody.id, {
      stage_name: cody.stage_name,
      real_name: cody.real_name,
      email: null,
      is_active: false,
    });
    expect(repo.findIdentity(TEAM, "UCODY")?.recruiterId).toBe(cody.id);
    const result = await ingest(
      parentEvent({
        eventId: "EvInactive",
        text: "Sam Stone",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("pending_review");
    expect(db.records.map((record) => record.id)).toEqual([historical.id]);
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
    expect(db.recruiters).toHaveLength(2);
  });

  it("corrects an unhired arrival and refuses the correction after hire", async () => {
    const { db, service, ingest, cody, riley } = await harness();
    const ts = tsFor("2026-04-02");
    await ingest(parentEvent({ eventId: "EvHire", text: "Jane Doe", ts, blocks: mentionBlocks("UCODY") }));
    await ingest(
      replyEvent({
        eventId: "EvCorrect",
        text: "correct recruiter <@URILEY>",
        ts: `${ts}.4`,
        threadTs: ts,
        user: "UCODY",
      }),
    );
    expect(db.records[0]?.recruiter_id).toBe(riley.id);
    expect(db.records[0]?.hired_on).toBeNull();
    const recordId = db.records[0]?.id;
    if (!recordId) throw new Error("record");
    await service.hire({ record_id: recordId, hired_on: "2026-04-03" });
    await ingest(
      replyEvent({
        eventId: "EvCorrectAgain",
        text: "correct recruiter <@UCODY>",
        ts: `${ts}.5`,
        threadTs: ts,
        user: "UCODY",
      }),
    );
    const detail = await detailOf(db, recordId, "2026-04-03");
    expect(detail.recruiter.id).toBe(riley.id);
    expect(detail.record.hired_on).toBe("2026-04-03");
    expect(detail.drugTestFirstLoad).toBeNull();
    expect(cody.id).not.toBe(detail.recruiter.id);
  });

  it("does not record when thread history cannot be read", async () => {
    const { db, ingest } = await harness({
      fetchReplies: async () => ({ ok: false, error: "missing_scope" }),
    });
    const result = await ingest(
      parentEvent({
        eventId: "EvHistory",
        text: "Jane Doe",
        ts: tsFor("2026-04-02"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(result.processingStatus).toBe("pending_review");
    expect(db.records).toHaveLength(0);
  });

  it("holds automatic recording until an administrator confirms it", async () => {
    const world = await harness({ recordPolicy: "hold" });
    const ts = tsFor("2026-04-02");
    const held = await world.ingest(
      parentEvent({ eventId: "EvHold", text: "Jane Doe", ts, blocks: mentionBlocks("UCODY") }),
    );
    expect(held.processingStatus).toBe("pending_review");
    expect(world.db.records).toHaveLength(0);
    const resolved = await resolveSlackIntake(world.deps, {
      intakeId: held.intakeId ?? "",
      recruiterId: world.cody.id,
      reportingDate: "2026-04-02",
      driverName: "Jane Doe",
    });
    expect(resolved.ok).toBe(true);
    expect(world.db.records).toHaveLength(1);
    expect(world.db.records[0]?.hired_on).toBeNull();
  });

  it("uses the message date when the organization timezone is unset", async () => {
    const { db, ingest } = await harness({ timeZone: null });
    const ts = tsFor("2026-04-03");
    const result = await ingest(
      parentEvent({ eventId: "EvDate", text: "Jane Doe", ts, blocks: mentionBlocks("UCODY") }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.records[0]?.arrived_on).toBe("2026-04-03");
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("reads a driver name before the city and counts one arrival for the tagged recruiter", async () => {
    const { db, ingest, cody } = await harness({ timeZone: null });
    const ts = tsFor("2026-10-29");
    const result = await ingest(
      parentEvent({ eventId: "EvCity", text: "Mark Mark, Gary IN", ts, blocks: mentionBlocks("UCODY") }),
    );
    expect(result.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(1);
    expect(db.records[0]?.recruiter_id).toBe(cody.id);
    expect(db.records[0]?.arrived_on).toBe("2026-10-29");
    expect(db.records[0]?.hired_on).toBeNull();
  });

  it("counts each driver in a channel post and leaves hired empty", async () => {
    const { db, ingest, cody } = await harness();
    const ts = tsFor("2026-10-29");
    const paired = await ingest(
      parentEvent({
        eventId: "EvPair",
        text: "Darin Jarman / Daye Priscilla jax-fl",
        ts,
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(paired.processingStatus).toBe("processed");
    expect(db.records).toHaveLength(2);
    expect(db.records.every((record) => record.recruiter_id === cody.id && record.hired_on === null)).toBe(true);

    const longName = await ingest(
      parentEvent({
        eventId: "EvLong",
        text: "Franklin Michael Cleo, Gary IN",
        ts: tsFor("2026-10-28"),
        blocks: mentionBlocks("UCODY"),
      }),
    );
    expect(longName.processingStatus).toBe("processed");
    const people = await db.listPeople();
    expect(people.some((person) => person.first_name === "Franklin" && person.last_name === "Michael Cleo")).toBe(
      true,
    );
  });
});

describe("slack reporting date", () => {
  it("converts the message timestamp in the organization timezone", () => {
    const ts = String(Date.UTC(2026, 3, 3, 2, 0, 0) / 1000);
    expect(calendarDateFromSlackTs(ts, "America/New_York")).toBe("2026-04-02");
    expect(calendarDateFromSlackTs(ts, "UTC")).toBe("2026-04-03");
    expect(calendarDateFromSlackTs(ts, null)).toBe("2026-04-03");
  });
});
