import { z } from "zod";

import { isIsoDate } from "@/lib/dates";

const isoDate = z
  .string()
  .trim()
  .refine((value) => isIsoDate(value), "Enter a valid date.");

export const analyticsPeriodPresetSchema = z.enum([
  "today",
  "yesterday",
  "this_week",
  "last_week",
  "this_month",
  "last_month",
  "custom",
]);

export const analyticsQuerySchema = z
  .object({
    preset: analyticsPeriodPresetSchema,
    asOf: isoDate.optional(),
    start: isoDate.optional(),
    end: isoDate.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.preset === "custom") {
      if (!value.start || !value.end) {
        ctx.addIssue({
          code: "custom",
          message: "Custom analytics periods require start and end dates.",
        });
      }
    }
  });

export type AnalyticsQueryInput = z.infer<typeof analyticsQuerySchema>;
