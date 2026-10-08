/**
 * Domain shapes for later phases. No tables or CRUD in Phase 0.
 * Hired without Terminal is allowed until that rule is confirmed.
 */
export type Recruiter = {
  id: string;
  stage_name: string;
  real_name: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type Driver = {
  id: string;
  first_name: string;
  last_name: string;
  recruiter_id: string;
  terminal_arrived_on: string | null;
  hired_on: string | null;
  employment_ended_on: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};
