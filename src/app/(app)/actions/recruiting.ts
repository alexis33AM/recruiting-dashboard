"use server";

import { revalidatePath } from "next/cache";
import { redirect, unstable_rethrow } from "next/navigation";

import { toUserFacingError } from "@/lib/recruiting/errors";
import { getRecruitingService } from "@/lib/recruiting/server";
import { assertIpAllowed } from "@/lib/security/request-access";

import type { Person } from "@/lib/recruiting/types";

export type ActionState = {
  ok: boolean;
  message?: string;
  code?: string;
  id?: string;
  matches?: Person[];
};

function fail(error: unknown): ActionState {
  unstable_rethrow(error);
  const mapped = toUserFacingError(error);
  return { ok: false, message: mapped.message, code: mapped.code };
}

function formString(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function formChecked(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function revalidateRecruiting() {
  revalidatePath("/people");
  revalidatePath("/recruiters");
  revalidatePath("/drivers");
}

export async function searchPeopleAction(query: string) {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    return { ok: true as const, people: await service.searchPeople(query) };
  } catch (error) {
    unstable_rethrow(error);
    const mapped = toUserFacingError(error);
    return { ok: false as const, people: [], message: mapped.message };
  }
}

export async function createPersonAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const result = await service.createPerson({
      first_name: formString(formData, "first_name"),
      last_name: formString(formData, "last_name"),
      phone: formString(formData, "phone"),
      confirm_new: formChecked(formData, "confirm_new"),
    });
    if (!result.created) {
      return {
        ok: false,
        code: "possible_matches",
        matches: result.matches,
        message:
          "Possible existing people matched this name or phone. Select one of them, or confirm you want to create a new person. Phone numbers are never merged automatically.",
      };
    }
    revalidateRecruiting();
    redirect(`/people/${result.person.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updatePersonAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const id = formString(formData, "id");
    await service.updatePerson(id, {
      first_name: formString(formData, "first_name"),
      last_name: formString(formData, "last_name"),
      phone: formString(formData, "phone"),
    });
    revalidateRecruiting();
    redirect(`/people/${id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function createRecruiterAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const recruiter = await service.createRecruiter({
      stage_name: formString(formData, "stage_name"),
      real_name: formString(formData, "real_name"),
      email: formString(formData, "email"),
    });
    revalidateRecruiting();
    redirect(`/recruiters/${recruiter.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateRecruiterAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const id = formString(formData, "id");
    await service.updateRecruiter(id, {
      stage_name: formString(formData, "stage_name"),
      real_name: formString(formData, "real_name"),
      email: formString(formData, "email"),
      is_active: formChecked(formData, "is_active"),
    });
    revalidateRecruiting();
    redirect(`/recruiters/${id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function createDriverRecordAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const created = await service.createDriverRecord({
      person_id: formString(formData, "person_id"),
      recruiter_id: formString(formData, "recruiter_id"),
      arrived_on: formString(formData, "arrived_on"),
      hired_on: formString(formData, "hired_on"),
      notes: formString(formData, "notes"),
    });
    revalidateRecruiting();
    redirect(`/drivers/${created.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function hireDriverRecordAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const recordId = formString(formData, "record_id");
    await service.hire({
      record_id: recordId,
      hired_on: formString(formData, "hired_on"),
    });
    revalidateRecruiting();
    return { ok: true, id: recordId };
  } catch (error) {
    return fail(error);
  }
}

export async function endEmploymentAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const recordId = formString(formData, "record_id");
    await service.endEmployment({
      record_id: recordId,
      ended_on: formString(formData, "ended_on"),
    });
    revalidateRecruiting();
    return { ok: true, id: recordId };
  } catch (error) {
    return fail(error);
  }
}

export async function previewReturnAction(personId: string, returnDate: string) {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const preview = await service.previewReturn({
      person_id: personId,
      return_date: returnDate,
    });
    return { ok: true as const, preview };
  } catch (error) {
    unstable_rethrow(error);
    const mapped = toUserFacingError(error);
    return { ok: false as const, message: mapped.message, code: mapped.code };
  }
}

export async function recordReturnAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const result = await service.recordReturn({
      person_id: formString(formData, "person_id"),
      return_date: formString(formData, "return_date"),
      arrived_on: formString(formData, "arrived_on"),
      recruiter_id: formString(formData, "recruiter_id"),
      notes: formString(formData, "notes"),
    });
    revalidateRecruiting();
    redirect(`/drivers/${result.driverRecordId}`);
  } catch (error) {
    return fail(error);
  }
}

export async function recordDrugTestFirstLoadAction(
  _prev: ActionState | null,
  formData: FormData,
): Promise<ActionState> {
  try {
    await assertIpAllowed("recruiting");
    const service = await getRecruitingService();
    const recordId = formString(formData, "record_id");
    await service.recordDrugTestFirstLoad({
      record_id: recordId,
      occurred_on: formString(formData, "occurred_on"),
    });
    revalidateRecruiting();
    return { ok: true, id: recordId };
  } catch (error) {
    return fail(error);
  }
}
