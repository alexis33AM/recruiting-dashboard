import type { AppRole } from "@/lib/config/auth";
import { DRUG_TEST_FIRST_LOAD_BONUS_USD, DRUG_TEST_FIRST_LOAD_KIND } from "@/lib/recruiting/bonus";
import { BusinessError } from "@/lib/recruiting/errors";
import type { RecruitingDataAccess } from "@/lib/recruiting/data-access";
import { isPaidEarnedAsOf } from "@/lib/recruiting/paid";
import { classifyReturn, eligibilityDate, episodeCoversDate } from "@/lib/recruiting/return-routing";
import type {
  CreateDriverRecordInput,
  CreatePersonInput,
  CreateRecruiterInput,
  EndEmploymentInput,
  HireInput,
  PreviewReturnInput,
  RecordReturnInput,
  UpdatePersonInput,
  UpdateRecruiterInput,
} from "@/lib/recruiting/schemas";
import type {
  DriverRecord,
  DriverRecordListItem,
  DriverRecordPaid,
  DrugTestFirstLoadBonus,
  EmploymentEpisode,
  Person,
  Recruiter,
} from "@/lib/recruiting/types";

function nowIso() {
  return new Date().toISOString();
}

function id() {
  return crypto.randomUUID();
}

function rangesOverlap(
  aStart: string,
  aEnd: string | null,
  bStart: string,
  bEnd: string | null,
) {
  const aHi = aEnd ?? "9999-12-31";
  const bHi = bEnd ?? "9999-12-31";
  return aStart < bHi && bStart < aHi;
}

export function createMemoryRecruitingAccess(options?: {
  authorized?: boolean;
  role?: AppRole;
}): RecruitingDataAccess & {
  people: Person[];
  recruiters: Recruiter[];
  records: DriverRecord[];
  episodes: EmploymentEpisode[];
  milestones: DrugTestFirstLoadBonus[];
} {
  const authorized = options?.authorized ?? true;
  const sessionRole: AppRole = options?.role ?? "admin";
  const people: Person[] = [];
  const recruiters: Recruiter[] = [];
  const records: DriverRecord[] = [];
  const episodes: EmploymentEpisode[] = [];
  const milestones: DrugTestFirstLoadBonus[] = [];
  let bonusLock = Promise.resolve();

  function latestEnded(personId: string) {
    return [...episodes]
      .filter((episode) => episode.person_id === personId && episode.ended_on)
      .sort((a, b) => {
        if (a.ended_on === b.ended_on) {
          return a.started_on < b.started_on ? 1 : -1;
        }
        return (a.ended_on ?? "") < (b.ended_on ?? "") ? 1 : -1;
      })[0];
  }

  function paidOnFor(record: DriverRecord): string | null {
    if (!record.hired_on) {
      return null;
    }
    const eligibility = eligibilityDate(record.hired_on);
    const covers = episodes.some(
      (episode) =>
        episode.driver_record_id === record.id &&
        episodeCoversDate(episode.started_on, episode.ended_on, eligibility),
    );
    return covers ? eligibility : null;
  }

  function isRecordActive(record: DriverRecord) {
    return (
      record.hired_on !== null &&
      episodes.some((episode) => episode.driver_record_id === record.id && episode.ended_on === null)
    );
  }

  const api: RecruitingDataAccess = {
    async getSessionRole() {
      return sessionRole;
    },

    async searchPeople(query) {
      const q = query.trim().toLowerCase();
      if (!q) {
        return [...people];
      }
      return people.filter((person) => {
        const haystack = `${person.first_name} ${person.last_name} ${person.phone ?? ""}`.toLowerCase();
        return haystack.includes(q) || (person.phone ?? "").includes(query.trim());
      });
    },

    async listPeople() {
      return [...people];
    },

    async getPerson(personId) {
      return people.find((person) => person.id === personId) ?? null;
    },

    async insertPerson(input: CreatePersonInput) {
      const person: Person = {
        id: id(),
        first_name: input.first_name.trim(),
        last_name: input.last_name.trim(),
        phone: input.phone,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      people.push(person);
      return person;
    },

    async updatePerson(personId, input: UpdatePersonInput) {
      const person = people.find((row) => row.id === personId);
      if (!person) {
        throw new BusinessError("not_found", "Person not found.");
      }
      person.first_name = input.first_name.trim();
      person.last_name = input.last_name.trim();
      person.phone = input.phone;
      person.updated_at = nowIso();
      return person;
    },

    async listRecruiters() {
      return [...recruiters];
    },

    async getRecruiter(recruiterId) {
      return recruiters.find((row) => row.id === recruiterId) ?? null;
    },

    async insertRecruiter(input: CreateRecruiterInput) {
      const recruiter: Recruiter = {
        id: id(),
        stage_name: input.stage_name.trim(),
        real_name: input.real_name.trim(),
        email: input.email,
        is_active: true,
        created_at: nowIso(),
        updated_at: nowIso(),
      };
      recruiters.push(recruiter);
      return recruiter;
    },

    async updateRecruiter(recruiterId, input: UpdateRecruiterInput) {
      const recruiter = recruiters.find((row) => row.id === recruiterId);
      if (!recruiter) {
        throw new BusinessError("not_found", "Recruiter not found.");
      }
      recruiter.stage_name = input.stage_name.trim();
      recruiter.real_name = input.real_name.trim();
      recruiter.email = input.email;
      recruiter.is_active = input.is_active;
      recruiter.updated_at = nowIso();
      return recruiter;
    },

    async listDriverRecords() {
      return records.map((record) => {
        const person = people.find((row) => row.id === record.person_id);
        const recruiter = recruiters.find((row) => row.id === record.recruiter_id);
        if (!person || !recruiter) {
          throw new Error("statistical driver record not found");
        }
        const paidOn = paidOnFor(record);
        return {
          ...record,
          paid_on: paidOn,
          paid_earned_today: isPaidEarnedAsOf(paidOn, nowIso().slice(0, 10)),
          person: {
            id: person.id,
            first_name: person.first_name,
            last_name: person.last_name,
            phone: person.phone,
          },
          recruiter: {
            id: recruiter.id,
            stage_name: recruiter.stage_name,
            real_name: recruiter.real_name,
            is_active: recruiter.is_active,
          },
          isActive: isRecordActive(record),
        } satisfies DriverRecordListItem;
      });
    },

    async getDriverRecordDetail(recordId, paidAsOf) {
      const record = records.find((row) => row.id === recordId);
      if (!record) {
        return null;
      }
      const person = people.find((row) => row.id === record.person_id);
      const recruiter = recruiters.find((row) => row.id === record.recruiter_id);
      if (!person || !recruiter) {
        return null;
      }
      const paidOn = paidOnFor(record);
      const recordPaid: DriverRecordPaid = {
        ...record,
        paid_on: paidOn,
        paid_earned_today: isPaidEarnedAsOf(paidOn, paidAsOf),
      };
      return {
        record: recordPaid,
        person,
        recruiter,
        episodes: episodes.filter((episode) => episode.driver_record_id === recordId),
        isActive: isRecordActive(record),
        paidOn,
        paidEarnedAsOf: isPaidEarnedAsOf(paidOn, paidAsOf),
        drugTestFirstLoad:
          milestones.find((milestone) => milestone.driver_record_id === recordId) ?? null,
      };
    },

    async insertDriverRecord(input: CreateDriverRecordInput) {
      const recruiter = recruiters.find((row) => row.id === input.recruiter_id);
      if (!recruiter?.is_active) {
        throw new BusinessError("inactive_recruiter", "This recruiter is inactive and cannot be selected for a new record.");
      }
      if (records.some((row) => row.person_id === input.person_id && isRecordActive(row))) {
        throw new Error("person already has an Active statistical driver record");
      }
      const prior = records.filter((row) => row.person_id === input.person_id);
      if (prior.length > 0) {
        const ended = latestEnded(input.person_id);
        if (!ended?.ended_on) {
          throw new Error("cannot create another statistical record without a prior employment end date");
        }
        if (!input.arrived_on) {
          throw new Error("a new statistical record after prior employment requires arrived_on to measure the rehire gap");
        }
        const { routing } = classifyReturn(ended.ended_on, input.arrived_on);
        if (routing === "same_record") {
          throw new Error("return must continue statistical record");
        }
      }
      const record: DriverRecord = {
        id: id(),
        person_id: input.person_id,
        recruiter_id: input.recruiter_id,
        arrived_on: input.arrived_on,
        hired_on: null,
        notes: input.notes,
        created_at: nowIso(),
        updated_at: nowIso(),
        created_by: "memory",
        updated_by: "memory",
      };
      records.push(record);
      if (input.hired_on) {
        await api.hire({ record_id: record.id, hired_on: input.hired_on });
      }
      return { id: record.id };
    },

    async previewReturn(input: PreviewReturnInput) {
      const ended = latestEnded(input.person_id);
      if (!ended?.ended_on) {
        throw new Error("a return episode requires a prior employment end date");
      }
      try {
        const { routing, gapDays } = classifyReturn(ended.ended_on, input.return_date);
        const source = records.find((row) => row.id === ended.driver_record_id);
        if (!source) {
          throw new Error("statistical driver record not found");
        }
        return {
          routing,
          gapDays,
          sourceRecordId: source.id,
          latestEndedOn: ended.ended_on,
          recruiterId: source.recruiter_id,
        };
      } catch (error) {
        if (error instanceof Error && error.message === "invalid return date") {
          throw new Error("return date cannot be before the previous employment end date");
        }
        throw error;
      }
    },

    async recordReturn(input: RecordReturnInput) {
      const preview = await api.previewReturn(input);
      if (preview.routing === "same_record") {
        const record = records.find((row) => row.id === preview.sourceRecordId);
        if (!record?.hired_on) {
          throw new Error("employment episode cannot exist without hired_on");
        }
        insertEpisode(preview.sourceRecordId, input.person_id, input.return_date, null);
        const episode = episodes[episodes.length - 1];
        return {
          routing: "same_record" as const,
          driverRecordId: preview.sourceRecordId,
          episodeId: episode?.id ?? null,
          gapDays: preview.gapDays,
        };
      }
      if (!input.arrived_on) {
        throw new Error("a new statistical record after prior employment requires arrived_on to measure the rehire gap");
      }
      if (!input.recruiter_id) {
        throw new Error("recruiter is required");
      }
      const created = await api.insertDriverRecord({
        person_id: input.person_id,
        recruiter_id: input.recruiter_id,
        arrived_on: input.arrived_on,
        hired_on: null,
        notes: input.notes,
      });
      return {
        routing: "new_record" as const,
        driverRecordId: created.id,
        episodeId: null,
        gapDays: preview.gapDays,
      };
    },

    async hire(input: HireInput) {
      const record = records.find((row) => row.id === input.record_id);
      if (!record) {
        throw new Error("statistical driver record not found");
      }
      if (record.hired_on) {
        throw new Error("record already hired");
      }
      record.hired_on = input.hired_on;
      record.updated_at = nowIso();
      insertEpisode(record.id, record.person_id, input.hired_on, null);
    },

    async endEmployment(input: EndEmploymentInput) {
      const open = episodes.find(
        (episode) => episode.driver_record_id === input.record_id && episode.ended_on === null,
      );
      if (!open) {
        throw new Error("invalid employment dates");
      }
      if (!(open.started_on < input.ended_on)) {
        throw new Error("invalid employment dates");
      }
      open.ended_on = input.ended_on;
      open.updated_at = nowIso();
    },

    async recordDrugTestFirstLoad(input) {
      if (!authorized) {
        throw new BusinessError("unauthorized", "You are not authorized to perform this operation.");
      }

      let release!: () => void;
      const previous = bonusLock;
      bonusLock = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      try {
        const record = records.find((row) => row.id === input.record_id);
        if (!record) {
          throw new Error("statistical driver record not found");
        }
        const recruiter = recruiters.find((row) => row.id === record.recruiter_id);
        if (!recruiter) {
          throw new Error("recruiter not found");
        }
        if (
          milestones.some(
            (milestone) =>
              milestone.driver_record_id === record.id && milestone.kind === DRUG_TEST_FIRST_LOAD_KIND,
          )
        ) {
          throw new Error("drug test + first load bonus already recorded for this statistical record");
        }
        const milestone: DrugTestFirstLoadBonus = {
          id: id(),
          driver_record_id: record.id,
          person_id: record.person_id,
          recruiter_id: record.recruiter_id,
          kind: DRUG_TEST_FIRST_LOAD_KIND,
          occurred_on: input.occurred_on,
          amount_usd: DRUG_TEST_FIRST_LOAD_BONUS_USD,
          created_at: nowIso(),
        };
        milestones.push(milestone);
        return milestone;
      } finally {
        release();
      }
    },

    async correctUnhiredArrival(input) {
      const record = records.find((row) => row.id === input.record_id);
      if (!record) {
        throw new Error("statistical driver record not found");
      }
      if (record.hired_on) {
        throw new Error("record already hired");
      }
      if (episodes.some((episode) => episode.driver_record_id === record.id)) {
        throw new Error("invalid employment dates");
      }
      if (milestones.some((milestone) => milestone.driver_record_id === record.id)) {
        throw new Error("drug test + first load bonus already recorded for this statistical record");
      }
      if (input.recruiter_id && input.recruiter_id !== record.recruiter_id) {
        const recruiter = recruiters.find((row) => row.id === input.recruiter_id);
        if (!recruiter?.is_active) {
          throw new BusinessError(
            "inactive_recruiter",
            "This recruiter is inactive and cannot be selected for a new record.",
          );
        }
        record.recruiter_id = input.recruiter_id;
      }
      if (input.person_id && input.person_id !== record.person_id) {
        const person = people.find((row) => row.id === input.person_id);
        if (!person) {
          throw new Error("person not found");
        }
        if (
          records.some(
            (row) => row.id !== record.id && row.person_id === person.id && isRecordActive(row),
          )
        ) {
          throw new Error("person already has an Active statistical driver record");
        }
        const prior = records.filter((row) => row.id !== record.id && row.person_id === person.id);
        if (prior.length > 0) {
          const ended = latestEnded(person.id);
          if (!ended?.ended_on) {
            throw new Error("cannot create another statistical record without a prior employment end date");
          }
          if (!record.arrived_on) {
            throw new Error("a new statistical record after prior employment requires arrived_on to measure the rehire gap");
          }
          const { routing } = classifyReturn(ended.ended_on, record.arrived_on);
          if (routing === "same_record") {
            throw new Error("return must continue statistical record");
          }
        }
        record.person_id = person.id;
      }
      record.updated_at = nowIso();
      record.updated_by = "slack";
    },
  };

  function insertEpisode(
    driverRecordId: string,
    personId: string,
    startedOn: string,
    endedOn: string | null,
  ) {
    const record = records.find((row) => row.id === driverRecordId);
    if (!record?.hired_on) {
      throw new Error("employment episode cannot exist without hired_on");
    }
    const prior = episodes.filter((episode) => episode.driver_record_id === driverRecordId);
    if (prior.length === 0 && startedOn !== record.hired_on) {
      throw new Error("first employment episode started_on must equal hired_on and cannot be changed");
    }
    if (episodes.some((episode) => episode.person_id === personId && episode.ended_on === null)) {
      throw new Error("duplicate key value violates unique constraint employment_episodes_one_open_per_person");
    }
    if (
      episodes.some(
        (episode) =>
          episode.person_id === personId &&
          rangesOverlap(episode.started_on, episode.ended_on, startedOn, endedOn),
      )
    ) {
      throw new Error("overlap");
    }
    episodes.push({
      id: id(),
      driver_record_id: driverRecordId,
      person_id: personId,
      started_on: startedOn,
      ended_on: endedOn,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
  }

  return Object.assign(api, { people, recruiters, records, episodes, milestones });
}
