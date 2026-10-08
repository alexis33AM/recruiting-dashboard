export const BUSINESS_ERROR_CODES = [
  "unauthorized",
  "not_configured",
  "validation",
  "not_found",
  "already_active",
  "already_hired",
  "invalid_return_date",
  "return_requires_ended_episode",
  "return_requires_new_record",
  "return_must_use_existing_record",
  "invalid_employment_dates",
  "inactive_recruiter",
  "person_required",
  "bonus_already_recorded",
] as const;

export type BusinessErrorCode = (typeof BUSINESS_ERROR_CODES)[number];

export class BusinessError extends Error {
  readonly code: BusinessErrorCode;

  constructor(code: BusinessErrorCode, message: string) {
    super(message);
    this.name = "BusinessError";
    this.code = code;
  }
}

const MESSAGE_MAP: Array<{ match: RegExp; code: BusinessErrorCode; message: string }> = [
  {
    match: /person already has an Active statistical driver record/i,
    code: "already_active",
    message: "This person already has an Active statistical driver record.",
  },
  {
    match: /record already hired|hired_on cannot change once set/i,
    code: "already_hired",
    message: "This record is already hired. The hire date cannot be changed.",
  },
  {
    match: /return date cannot be before|invalid return date/i,
    code: "invalid_return_date",
    message: "The return date is invalid. It cannot be before the previous employment end date.",
  },
  {
    match: /a return episode requires a prior employment end date/i,
    code: "return_requires_ended_episode",
    message: "A return requires a prior ended employment episode.",
  },
  {
    match: /requires a new statistical record|requires arrived_on to measure the rehire gap/i,
    code: "return_requires_new_record",
    message:
      "This return is more than 10 days after employment ended. Create a new statistical driver record with its own Arrival.",
  },
  {
    match: /must continue statistical record|must attach to statistical record|must continue the same statistical record/i,
    code: "return_must_use_existing_record",
    message:
      "This return is within 10 days of the last employment end. It must stay on the existing statistical record with no new Arrival.",
  },
  {
    match: /recruiter inactive\/not selectable/i,
    code: "inactive_recruiter",
    message: "This recruiter is inactive and cannot be selected for a new record.",
  },
  {
    match: /recruiter not found|recruiter is required/i,
    code: "inactive_recruiter",
    message: "Select an active recruiter.",
  },
  {
    match: /invalid employment dates|employment episode cannot exist without hired_on|end_after_start|overlap/i,
    code: "invalid_employment_dates",
    message: "The employment dates are invalid.",
  },
  {
    match: /exclusion_violation|no_person_overlap|one_open_per_person/i,
    code: "invalid_employment_dates",
    message: "The employment dates overlap an existing episode or leave more than one open episode.",
  },
  {
    match: /drug test \+ first load bonus already recorded|driver_record_milestones_one_per_record_kind/i,
    code: "bonus_already_recorded",
    message: "Drug Test + First Load is already recorded for this statistical record.",
  },
  {
    match: /milestone date is required/i,
    code: "validation",
    message: "Enter the date this Drug Test + First Load milestone was completed.",
  },
  {
    match: /statistical driver record not found|person not found/i,
    code: "not_found",
    message: "The requested record was not found.",
  },
];

export function mapDatabaseError(error: { message?: string; code?: string } | string): BusinessError {
  const message = typeof error === "string" ? error : (error.message ?? "");
  const pgCode = typeof error === "string" ? undefined : error.code;

  if (pgCode === "42501" || /permission denied|row-level security|^unauthorized$/i.test(message)) {
    return new BusinessError("unauthorized", "You are not authorized to perform this operation.");
  }

  for (const entry of MESSAGE_MAP) {
    if (entry.match.test(message)) {
      return new BusinessError(entry.code, entry.message);
    }
  }

  if (pgCode === "23514" || pgCode === "23505" || pgCode === "23P01") {
    return new BusinessError("invalid_employment_dates", "The database rejected this change because it breaks an employment rule.");
  }

  return new BusinessError("validation", "This operation could not be completed.");
}

export function toUserFacingError(error: unknown): BusinessError {
  if (error instanceof BusinessError) {
    return error;
  }
  if (error && typeof error === "object" && "message" in error) {
    return mapDatabaseError(error as { message?: string; code?: string });
  }
  if (error instanceof Error) {
    return mapDatabaseError(error.message);
  }
  return new BusinessError("validation", "This operation could not be completed.");
}
