import type {
  CreateDriverRecordInput,
  CreatePersonInput,
  CreateRecruiterInput,
  EndEmploymentInput,
  HireInput,
  PreviewReturnInput,
  RecordReturnInput,
  RecordDrugTestFirstLoadInput,
  UpdatePersonInput,
  UpdateRecruiterInput,
} from "@/lib/recruiting/schemas";
import type { AppRole } from "@/lib/config/auth";
import type {
  DriverRecordDetail,
  DriverRecordListItem,
  DrugTestFirstLoadBonus,
  Person,
  RecordReturnResult,
  Recruiter,
  ReturnPreview,
} from "@/lib/recruiting/types";

export type RecruitingDataAccess = {
  getSessionRole(): Promise<AppRole | null>;
  searchPeople(query: string): Promise<Person[]>;
  listPeople(): Promise<Person[]>;
  getPerson(id: string): Promise<Person | null>;
  insertPerson(input: CreatePersonInput): Promise<Person>;
  updatePerson(id: string, input: UpdatePersonInput): Promise<Person>;

  listRecruiters(): Promise<Recruiter[]>;
  getRecruiter(id: string): Promise<Recruiter | null>;
  insertRecruiter(input: CreateRecruiterInput): Promise<Recruiter>;
  updateRecruiter(id: string, input: UpdateRecruiterInput): Promise<Recruiter>;

  listDriverRecords(): Promise<DriverRecordListItem[]>;
  getDriverRecordDetail(id: string, paidAsOf: string): Promise<DriverRecordDetail | null>;
  insertDriverRecord(input: CreateDriverRecordInput): Promise<{ id: string }>;

  previewReturn(input: PreviewReturnInput): Promise<ReturnPreview>;
  recordReturn(input: RecordReturnInput): Promise<RecordReturnResult>;
  hire(input: HireInput): Promise<void>;
  endEmployment(input: EndEmploymentInput): Promise<void>;
  recordDrugTestFirstLoad(input: RecordDrugTestFirstLoadInput): Promise<DrugTestFirstLoadBonus>;
  correctUnhiredArrival(input: {
    record_id: string;
    recruiter_id?: string;
    person_id?: string;
  }): Promise<void>;
};
