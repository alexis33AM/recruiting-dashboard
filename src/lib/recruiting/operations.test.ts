import { describe, expect, it } from "vitest";

import { BusinessError, mapDatabaseError } from "@/lib/recruiting/errors";
import { createMemoryRecruitingAccess } from "@/lib/recruiting/memory-access";
import { createRecruitingService } from "@/lib/recruiting/operations";
import { isPaidEarnedAsOf } from "@/lib/recruiting/paid";
import { classifyReturn } from "@/lib/recruiting/return-routing";

async function setup() {
  const db = createMemoryRecruitingAccess();
  const service = createRecruitingService(db);
  const recruiter = await service.createRecruiter({ stage_name: "Riley Recruiter", real_name: "Riley Recruiter", email: null });
  const otherRecruiter = await service.createRecruiter({ stage_name: "Other Recruiter", real_name: "Other Recruiter", email: null });
  const created = await service.createPerson({
    first_name: "Ada",
    last_name: "Driver",
    phone: "555-0100",
  });
  if (!created.person) {
    throw new Error("expected person");
  }
  return { db, service, recruiter, otherRecruiter, person: created.person };
}

describe("recruiting business layer", () => {
  it("creates a person", async () => {
    const { person } = await setup();
    expect(person.first_name).toBe("Ada");
    expect(person.phone).toBe("555-0100");
  });

  it("manually links an existing person onto a statistical record", async () => {
    const { service, recruiter, person } = await setup();
    const record = await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: "2026-01-02",
      hired_on: null,
      notes: null,
    });
    const detail = await service.getDriverRecordDetail(record.id, "2026-01-02");
    expect(detail.person.id).toBe(person.id);
  });

  it("does not auto-merge people who share a phone number", async () => {
    const { service } = await setup();
    const suggested = await service.createPerson({
      first_name: "Bea",
      last_name: "Other",
      phone: "555-0100",
    });
    expect(suggested.created).toBe(false);
    expect(suggested.matches).toHaveLength(1);

    const created = await service.createPerson(
      {
        first_name: "Bea",
        last_name: "Other",
        phone: "555-0100",
        confirm_new: true,
      },
    );
    expect(created.created).toBe(true);
    expect(created.person?.id).not.toBe(suggested.matches[0]?.id);
  });

  it("creates a statistical record with Arrival and without Hired", async () => {
    const { service, recruiter, person } = await setup();
    const record = await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: "2026-01-05",
      hired_on: null,
      notes: null,
    });
    const detail = await service.getDriverRecordDetail(record.id, "2026-01-05");
    expect(detail.record.arrived_on).toBe("2026-01-05");
    expect(detail.record.hired_on).toBeNull();
    expect(detail.episodes).toHaveLength(0);
    expect(detail.isActive).toBe(false);
  });

  it("creates a statistical record with Hired and without Arrival", async () => {
    const { service, recruiter, person } = await setup();
    const record = await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    const detail = await service.getDriverRecordDetail(record.id, "2026-01-01");
    expect(detail.record.arrived_on).toBeNull();
    expect(detail.record.hired_on).toBe("2026-01-01");
    expect(detail.episodes).toEqual([
      expect.objectContaining({ started_on: "2026-01-01", ended_on: null }),
    ]);
    expect(detail.isActive).toBe(true);
  });

  it("creates the initial episode on hire and rejects changing hired_on", async () => {
    const { service, recruiter, person } = await setup();
    const record = await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: "2026-01-04",
      hired_on: null,
      notes: null,
    });
    await service.hire({ record_id: record.id, hired_on: "2026-01-10" });
    const hired = await service.getDriverRecordDetail(record.id, "2026-01-10");
    expect(hired.episodes[0]?.started_on).toBe("2026-01-10");

    await expect(service.hire({ record_id: record.id, hired_on: "2026-01-11" })).rejects.toMatchObject({
      code: "already_hired",
    });
  });

  it("ends employment and records <=10, 10, and 11 day returns correctly", async () => {
    const { service, recruiter, otherRecruiter, person } = await setup();
    const first = await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    await service.endEmployment({ record_id: first.id, ended_on: "2026-01-20" });

    const five = await service.recordReturn({
      person_id: person.id,
      return_date: "2026-01-25",
      arrived_on: null,
      recruiter_id: null,
      notes: null,
    });
    expect(five.routing).toBe("same_record");
    expect(five.driverRecordId).toBe(first.id);
    const afterFive = await service.getDriverRecordDetail(first.id, "2026-01-25");
    expect(afterFive.record.arrived_on).toBeNull();
    expect(afterFive.recruiter.id).toBe(recruiter.id);

    await service.endEmployment({ record_id: first.id, ended_on: "2026-02-01" });
    const ten = await service.recordReturn({
      person_id: person.id,
      return_date: "2026-02-11",
      arrived_on: null,
      recruiter_id: null,
      notes: null,
    });
    expect(ten.routing).toBe("same_record");

    await service.endEmployment({ record_id: first.id, ended_on: "2026-03-01" });
    const elevenPreview = await service.previewReturn({
      person_id: person.id,
      return_date: "2026-03-12",
    });
    expect(elevenPreview.routing).toBe("new_record");
    expect(elevenPreview.gapDays).toBe(11);

    await expect(
      service.recordReturn({
        person_id: person.id,
        return_date: "2026-03-12",
        arrived_on: null,
        recruiter_id: null,
        notes: null,
      }),
    ).rejects.toMatchObject({ code: "return_requires_new_record" });

    const created = await service.recordReturn({
      person_id: person.id,
      return_date: "2026-03-12",
      arrived_on: "2026-03-12",
      recruiter_id: otherRecruiter.id,
      notes: null,
    });
    expect(created.routing).toBe("new_record");
    expect(created.driverRecordId).not.toBe(first.id);
    const second = await service.getDriverRecordDetail(created.driverRecordId, "2026-03-12");
    expect(second.record.arrived_on).toBe("2026-03-12");
    expect(second.recruiter.id).toBe(otherRecruiter.id);
    expect(second.record.hired_on).toBeNull();
    const original = await service.getDriverRecordDetail(first.id, "2026-03-12");
    expect(original.recruiter.id).toBe(recruiter.id);
    expect(original.record.arrived_on).toBeNull();
  });

  it("derives Paid from eligibility coverage and the as-of predicate", async () => {
    const { service, recruiter, person } = await setup();
    const record = await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    const pending = await service.getDriverRecordDetail(record.id, "2026-01-30");
    expect(pending.paidOn).toBe("2026-01-31");
    expect(pending.paidEarnedAsOf).toBe(false);
    expect(isPaidEarnedAsOf(pending.paidOn, "2026-01-30")).toBe(false);

    const earned = await service.getDriverRecordDetail(record.id, "2026-01-31");
    expect(earned.paidEarnedAsOf).toBe(true);

    await service.endEmployment({ record_id: record.id, ended_on: "2026-03-01" });
    const afterLeave = await service.getDriverRecordDetail(record.id, "2026-03-15");
    expect(afterLeave.paidOn).toBe("2026-01-31");
    expect(afterLeave.paidEarnedAsOf).toBe(true);
    expect(afterLeave.isActive).toBe(false);
  });

  it("rejects a duplicate Active record and invalid lifecycle transitions", async () => {
    const { service, recruiter, person } = await setup();
    await service.createDriverRecord({
      person_id: person.id,
      recruiter_id: recruiter.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    await expect(
      service.createDriverRecord({
        person_id: person.id,
        recruiter_id: recruiter.id,
        arrived_on: "2026-06-01",
        hired_on: "2026-06-02",
        notes: null,
      }),
    ).rejects.toBeInstanceOf(BusinessError);

    await expect(
      service.recordReturn({
        person_id: person.id,
        return_date: "2026-02-01",
        arrived_on: null,
        recruiter_id: null,
        notes: null,
      }),
    ).rejects.toMatchObject({ code: "return_requires_ended_episode" });
  });

  it("rejects inactive recruiters for new records", async () => {
    const { service, recruiter, person } = await setup();
    await service.updateRecruiter(recruiter.id, {
      stage_name: recruiter.stage_name,
      real_name: recruiter.real_name,
      email: recruiter.email,
      is_active: false,
    });
    await expect(
      service.createDriverRecord({
        person_id: person.id,
        recruiter_id: recruiter.id,
        arrived_on: "2026-01-01",
        hired_on: null,
        notes: null,
      }),
    ).rejects.toMatchObject({ code: "inactive_recruiter" });
  });

  it("maps database errors to user-facing copy", () => {
    expect(mapDatabaseError("person already has an Active statistical driver record").code).toBe(
      "already_active",
    );
    expect(mapDatabaseError("record already hired").code).toBe("already_hired");
    expect(classifyReturn("2026-01-01", "2026-01-11").routing).toBe("same_record");
    expect(classifyReturn("2026-01-01", "2026-01-12").routing).toBe("new_record");
  });

  it("rejects recruiter management for members", async () => {
    const db = createMemoryRecruitingAccess({ role: "member" });
    const service = createRecruitingService(db);
    await expect(
      service.createRecruiter({ stage_name: "Riley Recruiter", real_name: "Riley Recruiter", email: null }),
    ).rejects.toMatchObject({ code: "unauthorized" });
  });
});
