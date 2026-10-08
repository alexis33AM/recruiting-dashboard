export type Person = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  created_at: string;
  updated_at: string;
};

export type Recruiter = {
  id: string;
  stage_name: string;
  real_name: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type EmploymentEpisode = {
  id: string;
  driver_record_id: string;
  person_id: string;
  started_on: string;
  ended_on: string | null;
  created_at: string;
  updated_at: string;
};

export type DriverRecord = {
  id: string;
  person_id: string;
  recruiter_id: string;
  arrived_on: string | null;
  hired_on: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};

export type DriverRecordPaid = DriverRecord & {
  paid_on: string | null;
  paid_earned_today: boolean;
};

export type DriverRecordListItem = DriverRecordPaid & {
  person: Pick<Person, "id" | "first_name" | "last_name" | "phone">;
  recruiter: Pick<Recruiter, "id" | "stage_name" | "real_name" | "is_active">;
  isActive: boolean;
};

export type ReturnPreview = {
  routing: "same_record" | "new_record";
  gapDays: number;
  sourceRecordId: string;
  latestEndedOn: string;
  recruiterId: string;
};

export type RecordReturnResult = {
  routing: "same_record" | "new_record";
  driverRecordId: string;
  episodeId: string | null;
  gapDays: number;
};

export type DrugTestFirstLoadBonus = {
  id: string;
  driver_record_id: string;
  person_id: string;
  recruiter_id: string;
  kind: "drug_test_first_load";
  occurred_on: string;
  amount_usd: number;
  created_at: string;
};

export type DriverRecordDetail = {
  record: DriverRecordPaid;
  person: Person;
  recruiter: Recruiter;
  episodes: EmploymentEpisode[];
  isActive: boolean;
  paidOn: string | null;
  paidEarnedAsOf: boolean;
  drugTestFirstLoad: DrugTestFirstLoadBonus | null;
};
