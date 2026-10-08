import { describe, expect, it } from "vitest";

import { DRUG_TEST_FIRST_LOAD_BONUS_USD } from "@/lib/recruiting/bonus";
import { createMemoryRecruitingAccess } from "@/lib/recruiting/memory-access";
import { createRecruitingService } from "@/lib/recruiting/operations";
import { recordDrugTestFirstLoadSchema } from "@/lib/recruiting/schemas";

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
  const record = await service.createDriverRecord({
    person_id: created.person.id,
    recruiter_id: recruiter.id,
    arrived_on: null,
    hired_on: "2026-01-01",
    notes: null,
  });
  return { db, service, recruiter, otherRecruiter, person: created.person, record };
}

describe("drug test + first load bonus", () => {
  it("records the milestone for the statistical record recruiter at $50", async () => {
    const { service, recruiter, record } = await setup();
    const bonus = await service.recordDrugTestFirstLoad({
      record_id: record.id,
      occurred_on: "2026-01-15",
    });
    expect(bonus.recruiter_id).toBe(recruiter.id);
    expect(bonus.amount_usd).toBe(DRUG_TEST_FIRST_LOAD_BONUS_USD);
    expect(bonus.occurred_on).toBe("2026-01-15");
    expect(bonus.driver_record_id).toBe(record.id);

    const detail = await service.getDriverRecordDetail(record.id, "2026-01-15");
    expect(detail.drugTestFirstLoad?.id).toBe(bonus.id);
    expect(detail.drugTestFirstLoad?.amount_usd).toBe(50);
  });

  it("rejects a second recording for the same statistical record", async () => {
    const { service, record, db } = await setup();
    await service.recordDrugTestFirstLoad({
      record_id: record.id,
      occurred_on: "2026-01-15",
    });
    await expect(
      service.recordDrugTestFirstLoad({
        record_id: record.id,
        occurred_on: "2026-01-16",
      }),
    ).rejects.toMatchObject({ code: "bonus_already_recorded" });
    expect(db.milestones.filter((row) => row.driver_record_id === record.id)).toHaveLength(1);
  });

  it("does not create two bonuses under concurrent duplicate attempts", async () => {
    const { service, record, db } = await setup();
    const results = await Promise.allSettled([
      service.recordDrugTestFirstLoad({ record_id: record.id, occurred_on: "2026-01-15" }),
      service.recordDrugTestFirstLoad({ record_id: record.id, occurred_on: "2026-01-15" }),
    ]);
    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    expect(db.milestones.filter((row) => row.driver_record_id === record.id)).toHaveLength(1);
  });

  it("keeps the bonus after the driver later leaves", async () => {
    const { service, record } = await setup();
    await service.recordDrugTestFirstLoad({
      record_id: record.id,
      occurred_on: "2026-01-15",
    });
    await service.endEmployment({ record_id: record.id, ended_on: "2026-03-01" });
    const detail = await service.getDriverRecordDetail(record.id, "2026-03-15");
    expect(detail.isActive).toBe(false);
    expect(detail.drugTestFirstLoad?.occurred_on).toBe("2026-01-15");
    expect(detail.drugTestFirstLoad?.amount_usd).toBe(50);
  });

  it("does not duplicate the bonus on a <=10-day return", async () => {
    const { service, record, db } = await setup();
    await service.recordDrugTestFirstLoad({
      record_id: record.id,
      occurred_on: "2026-01-15",
    });
    await service.endEmployment({ record_id: record.id, ended_on: "2026-02-01" });
    const returned = await service.recordReturn({
      person_id: (await service.getDriverRecordDetail(record.id, "2026-02-06")).person.id,
      return_date: "2026-02-06",
      arrived_on: null,
      recruiter_id: null,
      notes: null,
    });
    expect(returned.routing).toBe("same_record");
    expect(returned.driverRecordId).toBe(record.id);
    expect(db.milestones.filter((row) => row.driver_record_id === record.id)).toHaveLength(1);
    await expect(
      service.recordDrugTestFirstLoad({
        record_id: record.id,
        occurred_on: "2026-02-07",
      }),
    ).rejects.toMatchObject({ code: "bonus_already_recorded" });
  });

  it("allows an independent bonus on a >10-day new statistical record", async () => {
    const { service, record, otherRecruiter, person } = await setup();
    await service.recordDrugTestFirstLoad({
      record_id: record.id,
      occurred_on: "2026-01-15",
    });
    await service.endEmployment({ record_id: record.id, ended_on: "2026-02-01" });
    const created = await service.recordReturn({
      person_id: person.id,
      return_date: "2026-02-12",
      arrived_on: "2026-02-12",
      recruiter_id: otherRecruiter.id,
      notes: null,
    });
    expect(created.routing).toBe("new_record");
    const second = await service.recordDrugTestFirstLoad({
      record_id: created.driverRecordId,
      occurred_on: "2026-02-20",
    });
    expect(second.recruiter_id).toBe(otherRecruiter.id);
    expect(second.amount_usd).toBe(50);
    const original = await service.getDriverRecordDetail(record.id, "2026-02-20");
    expect(original.drugTestFirstLoad?.recruiter_id).not.toBe(otherRecruiter.id);
  });

  it("uses the record recruiter even if that recruiter is later deactivated", async () => {
    const { service, recruiter, record } = await setup();
    await service.updateRecruiter(recruiter.id, {
      stage_name: recruiter.stage_name,
      real_name: recruiter.real_name,
      email: recruiter.email,
      is_active: false,
    });
    const bonus = await service.recordDrugTestFirstLoad({
      record_id: record.id,
      occurred_on: "2026-01-15",
    });
    expect(bonus.recruiter_id).toBe(recruiter.id);
  });

  it("strips a client-supplied bonus amount", () => {
    const parsed = recordDrugTestFirstLoadSchema.parse({
      record_id: "00000000-0000-4000-8000-000000000001",
      occurred_on: "2026-01-15",
      amount_usd: 999,
      recruiter_id: "00000000-0000-4000-8000-000000000002",
    });
    expect(parsed).toEqual({
      record_id: "00000000-0000-4000-8000-000000000001",
      occurred_on: "2026-01-15",
    });
    expect(DRUG_TEST_FIRST_LOAD_BONUS_USD).toBe(50);
  });

  it("rejects unauthorized recording", async () => {
    const db = createMemoryRecruitingAccess({ authorized: false });
    const service = createRecruitingService(db);
    const recruiter = await service.createRecruiter({ stage_name: "Riley Recruiter", real_name: "Riley Recruiter", email: null });
    const created = await service.createPerson({
      first_name: "Ada",
      last_name: "Driver",
      phone: null,
    });
    const record = await service.createDriverRecord({
      person_id: created.person!.id,
      recruiter_id: recruiter.id,
      arrived_on: null,
      hired_on: "2026-01-01",
      notes: null,
    });
    await expect(
      service.recordDrugTestFirstLoad({
        record_id: record.id,
        occurred_on: "2026-01-15",
      }),
    ).rejects.toMatchObject({ code: "unauthorized" });
  });
});
