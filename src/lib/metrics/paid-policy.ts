import { addCalendarDays, compareIsoDates } from "@/lib/dates";

export type EmploymentEndOnEligibilityDay =
  | "must_remain_after_eligibility_day"
  | "inclusive_of_eligibility_day";

export type PaidPolicy = {
  eligibilityDays: number;
  dayCount: "calendar" | "business";
  employmentEndOnEligibilityDay: EmploymentEndOnEligibilityDay;
};

/**
 * Isolated Paid rules. Aggregations and dashboards must import from here
 * instead of inlining hire+30 logic. The eligibility-day edge case is
 * configurable because it is not a confirmed business rule.
 */
export const paidPolicy: PaidPolicy = {
  eligibilityDays: 30,
  dayCount: "calendar",
  employmentEndOnEligibilityDay: "must_remain_after_eligibility_day",
};

export type PaidOutcome =
  | { status: "not_hired"; paidOn: null }
  | { status: "pending"; paidOn: null; eligibleOn: string }
  | { status: "failed"; paidOn: null; eligibleOn: string }
  | { status: "paid"; paidOn: string; eligibleOn: string };

export function resolvePaidOutcome(input: {
  hiredOn: string | null;
  employmentEndedOn: string | null;
  asOf: string;
  policy?: PaidPolicy;
}): PaidOutcome {
  const policy = input.policy ?? paidPolicy;

  if (!input.hiredOn) {
    return { status: "not_hired", paidOn: null };
  }

  const eligibleOn = addCalendarDays(input.hiredOn, policy.eligibilityDays);

  if (compareIsoDates(input.asOf, eligibleOn) < 0) {
    return { status: "pending", paidOn: null, eligibleOn };
  }

  if (input.employmentEndedOn) {
    const endedVsEligible = compareIsoDates(
      input.employmentEndedOn,
      eligibleOn,
    );
    const endedTooEarly =
      policy.employmentEndOnEligibilityDay === "inclusive_of_eligibility_day"
        ? endedVsEligible < 0
        : endedVsEligible <= 0;

    if (endedTooEarly) {
      return { status: "failed", paidOn: null, eligibleOn };
    }
  }

  return { status: "paid", paidOn: eligibleOn, eligibleOn };
}
