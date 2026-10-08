import { z } from "zod";

import { isIsoDate } from "@/lib/dates";

const emptyToNullString = z.preprocess(
  (value) => (value === null || value === undefined ? "" : value),
  z.string().trim().transform((value) => (value === "" ? null : value)),
);

const isoDate = z.preprocess(
  (value) => (value === null || value === undefined ? "" : value),
  z
    .string()
    .trim()
    .refine((value) => value === "" || isIsoDate(value), "Enter a valid date.")
    .transform((value) => (value === "" ? null : value)),
);

const requiredIsoDate = z
  .string()
  .trim()
  .refine((value) => isIsoDate(value), "Enter a valid date.");

export const uuidSchema = z.string().uuid("Select a valid record.");

export const createPersonSchema = z.object({
  first_name: z.string().trim().min(1, "First name is required."),
  last_name: z.string().trim().min(1, "Last name is required."),
  phone: emptyToNullString,
  confirm_new: z.boolean().optional(),
});

export const updatePersonSchema = createPersonSchema.pick({
  first_name: true,
  last_name: true,
  phone: true,
});

export const searchPeopleSchema = z.object({
  query: z.string().trim(),
});

export const createRecruiterSchema = z.object({
  stage_name: z.string().trim().min(1, "Stage name is required."),
  real_name: z.string().trim().min(1, "Real name is required."),
  email: emptyToNullString.refine(
    (value) => value === null || /.+@.+\..+/.test(value),
    "Enter a valid email.",
  ),
});

export const updateRecruiterSchema = createRecruiterSchema.extend({
  is_active: z.boolean(),
});

export const createDriverRecordSchema = z.object({
  person_id: uuidSchema,
  recruiter_id: uuidSchema,
  arrived_on: isoDate,
  hired_on: isoDate,
  notes: emptyToNullString,
});

export const hireSchema = z.object({
  record_id: uuidSchema,
  hired_on: requiredIsoDate,
});

export const endEmploymentSchema = z.object({
  record_id: uuidSchema,
  ended_on: requiredIsoDate,
});

export const previewReturnSchema = z.object({
  person_id: uuidSchema,
  return_date: requiredIsoDate,
});

export const recordReturnSchema = previewReturnSchema.extend({
  arrived_on: isoDate,
  recruiter_id: z.preprocess(
    (value) => (value === null || value === undefined ? "" : value),
    z
      .string()
      .trim()
      .transform((value) => (value === "" ? null : value))
      .refine((value) => value === null || z.string().uuid().safeParse(value).success, "Select a valid recruiter."),
  ),
  notes: emptyToNullString,
});

export const recordDrugTestFirstLoadSchema = z.object({
  record_id: uuidSchema,
  occurred_on: requiredIsoDate,
});

export type CreatePersonInput = z.infer<typeof createPersonSchema>;
export type UpdatePersonInput = z.infer<typeof updatePersonSchema>;
export type CreateRecruiterInput = z.infer<typeof createRecruiterSchema>;
export type UpdateRecruiterInput = z.infer<typeof updateRecruiterSchema>;
export type CreateDriverRecordInput = z.infer<typeof createDriverRecordSchema>;
export type HireInput = z.infer<typeof hireSchema>;
export type EndEmploymentInput = z.infer<typeof endEmploymentSchema>;
export type PreviewReturnInput = z.infer<typeof previewReturnSchema>;
export type RecordReturnInput = z.infer<typeof recordReturnSchema>;
export type RecordDrugTestFirstLoadInput = z.infer<typeof recordDrugTestFirstLoadSchema>;
