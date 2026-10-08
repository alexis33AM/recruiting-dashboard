/**
 * Paid display helpers. Eligibility (`paid_on`) is computed in the database.
 * This module only applies the as-of predicate used for current reporting.
 */
export function isPaidEarnedAsOf(paidOn: string | null, asOf: string): boolean {
  return paidOn !== null && paidOn <= asOf;
}

export function utcTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
