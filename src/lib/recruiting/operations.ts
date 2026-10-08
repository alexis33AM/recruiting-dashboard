import { roleHasCapability, type Capability } from "@/lib/config/auth";
import { BusinessError, toUserFacingError } from "@/lib/recruiting/errors";
import type { RecruitingDataAccess } from "@/lib/recruiting/data-access";
import {
  createDriverRecordSchema,
  createPersonSchema,
  createRecruiterSchema,
  endEmploymentSchema,
  hireSchema,
  previewReturnSchema,
  recordDrugTestFirstLoadSchema,
  recordReturnSchema,
  searchPeopleSchema,
  updatePersonSchema,
  updateRecruiterSchema,
  type CreateDriverRecordInput,
  type CreatePersonInput,
  type CreateRecruiterInput,
  type EndEmploymentInput,
  type HireInput,
  type PreviewReturnInput,
  type RecordDrugTestFirstLoadInput,
  type RecordReturnInput,
  type UpdatePersonInput,
  type UpdateRecruiterInput,
} from "@/lib/recruiting/schemas";
import type { Person } from "@/lib/recruiting/types";

async function requireCapability(db: RecruitingDataAccess, capability: Capability) {
  const role = await db.getSessionRole();
  if (!role || !roleHasCapability(role, capability)) {
    throw new BusinessError("unauthorized", "You are not authorized to perform this operation.");
  }
}

function parseOrThrow<T>(schema: { safeParse: (data: unknown) => { success: true; data: T } | { success: false; error: { issues: Array<{ message: string }> } } }, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new BusinessError("validation", result.error.issues[0]?.message ?? "Invalid input.");
  }
  return result.data;
}

export function createRecruitingService(db: RecruitingDataAccess) {
  return {
    async searchPeople(query: string) {
      const input = parseOrThrow(searchPeopleSchema, { query });
      return db.searchPeople(input.query);
    },

    async listPeople() {
      return db.listPeople();
    },

    async getPerson(id: string) {
      const person = await db.getPerson(id);
      if (!person) {
        throw new BusinessError("not_found", "Person not found.");
      }
      return person;
    },

    async createPerson(input: CreatePersonInput, options?: { allowPossibleDuplicates?: boolean }) {
      const parsed = parseOrThrow(createPersonSchema, input);
      if (!options?.allowPossibleDuplicates && !parsed.confirm_new) {
        const matches = await suggestExistingPeople(db, parsed);
        if (matches.length > 0) {
          return { created: false as const, matches, person: null };
        }
      }
      const person = await db.insertPerson(parsed);
      return { created: true as const, matches: [] as Person[], person };
    },

    async updatePerson(id: string, input: UpdatePersonInput) {
      parseOrThrow(updatePersonSchema, input);
      const existing = await db.getPerson(id);
      if (!existing) {
        throw new BusinessError("not_found", "Person not found.");
      }
      return db.updatePerson(id, input);
    },

    async listRecruiters() {
      return db.listRecruiters();
    },

    async getRecruiter(id: string) {
      const recruiter = await db.getRecruiter(id);
      if (!recruiter) {
        throw new BusinessError("not_found", "Recruiter not found.");
      }
      return recruiter;
    },

    async createRecruiter(input: CreateRecruiterInput) {
      await requireCapability(db, "manage_recruiters");
      return db.insertRecruiter(parseOrThrow(createRecruiterSchema, input));
    },

    async updateRecruiter(id: string, input: UpdateRecruiterInput) {
      await requireCapability(db, "manage_recruiters");
      const parsed = parseOrThrow(updateRecruiterSchema, input);
      const existing = await db.getRecruiter(id);
      if (!existing) {
        throw new BusinessError("not_found", "Recruiter not found.");
      }
      return db.updateRecruiter(id, parsed);
    },

    async listDriverRecords() {
      return db.listDriverRecords();
    },

    async getDriverRecordDetail(id: string, paidAsOf: string) {
      const detail = await db.getDriverRecordDetail(id, paidAsOf);
      if (!detail) {
        throw new BusinessError("not_found", "Statistical driver record not found.");
      }
      return detail;
    },

    async createDriverRecord(input: CreateDriverRecordInput) {
      const parsed = parseOrThrow(createDriverRecordSchema, input);
      const person = await db.getPerson(parsed.person_id);
      if (!person) {
        throw new BusinessError("person_required", "Select an existing person. Matching phone numbers are never linked automatically.");
      }
      const recruiter = await db.getRecruiter(parsed.recruiter_id);
      if (!recruiter) {
        throw new BusinessError("not_found", "Recruiter not found.");
      }
      if (!recruiter.is_active) {
        throw new BusinessError("inactive_recruiter", "This recruiter is inactive and cannot be selected for a new record.");
      }
      try {
        const created = await db.insertDriverRecord({ ...parsed, hired_on: null });
        if (parsed.hired_on) {
          await db.hire({ record_id: created.id, hired_on: parsed.hired_on });
        }
        return created;
      } catch (error) {
        throw toUserFacingError(error);
      }
    },

    async previewReturn(input: PreviewReturnInput) {
      try {
        return await db.previewReturn(parseOrThrow(previewReturnSchema, input));
      } catch (error) {
        throw toUserFacingError(error);
      }
    },

    async recordReturn(input: RecordReturnInput) {
      const parsed = parseOrThrow(recordReturnSchema, input);
      try {
        const preview = await db.previewReturn({
          person_id: parsed.person_id,
          return_date: parsed.return_date,
        });
        if (preview.routing === "new_record") {
          if (!parsed.arrived_on) {
            throw new BusinessError(
              "return_requires_new_record",
              "This return is more than 10 days after employment ended. Create a new statistical driver record with its own Arrival.",
            );
          }
          if (!parsed.recruiter_id) {
            throw new BusinessError("inactive_recruiter", "Select an active recruiter for the new statistical record.");
          }
          const recruiter = await db.getRecruiter(parsed.recruiter_id);
          if (!recruiter?.is_active) {
            throw new BusinessError("inactive_recruiter", "This recruiter is inactive and cannot be selected for a new record.");
          }
        }
        return await db.recordReturn(parsed);
      } catch (error) {
        throw toUserFacingError(error);
      }
    },

    async hire(input: HireInput) {
      try {
        await db.hire(parseOrThrow(hireSchema, input));
      } catch (error) {
        throw toUserFacingError(error);
      }
    },

    async endEmployment(input: EndEmploymentInput) {
      try {
        await db.endEmployment(parseOrThrow(endEmploymentSchema, input));
      } catch (error) {
        throw toUserFacingError(error);
      }
    },

    async recordDrugTestFirstLoad(input: RecordDrugTestFirstLoadInput) {
      try {
        return await db.recordDrugTestFirstLoad(parseOrThrow(recordDrugTestFirstLoadSchema, input));
      } catch (error) {
        throw toUserFacingError(error);
      }
    },
  };
}

export type RecruitingService = ReturnType<typeof createRecruitingService>;

async function suggestExistingPeople(db: RecruitingDataAccess, input: CreatePersonInput): Promise<Person[]> {
  const searches = [
    db.searchPeople(`${input.first_name} ${input.last_name}`.trim()),
    input.phone ? db.searchPeople(input.phone) : Promise.resolve([] as Person[]),
  ];
  const found = (await Promise.all(searches)).flat();
  const unique = [...new Map(found.map((person) => [person.id, person])).values()];
  return unique.filter((person) => {
    const sameName =
      person.first_name.trim().toLowerCase() === input.first_name.trim().toLowerCase() &&
      person.last_name.trim().toLowerCase() === input.last_name.trim().toLowerCase();
    const digits = (value: string | null) => (value ?? "").replace(/\D/g, "");
    const samePhone = digits(input.phone) !== "" && digits(person.phone) === digits(input.phone);
    return sameName || samePhone;
  });
}
