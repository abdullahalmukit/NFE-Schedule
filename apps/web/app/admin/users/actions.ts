"use server";

import { revalidatePath } from "next/cache";
import { signupReviewForm, userEditForm, userStatusForm } from "@nfe/core";
import { getAdminContext } from "@/lib/admin";
import { formValues } from "@/lib/master-data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "../_components/action-form";

/** AUTH-8: approve or reject a pending account; the user is notified by the database. */
export async function reviewSignup(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const parsed = signupReviewForm.safeParse(formValues(form, ["id", "approve"]));
  if (!parsed.success) return { ok: false, message: tr("usr.err") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_signup", {
    p_user: parsed.data.id,
    p_approve: parsed.data.approve,
  });
  if (error) return { ok: false, message: tr("usr.err") };
  revalidatePath("/admin/users");
  return { ok: true, message: tr("usr.done") };
}

/** ADM-USR-1: active, alumni or disabled (RLS: users area only). */
export async function setUserStatus(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const parsed = userStatusForm.safeParse(formValues(form, ["id", "status"]));
  if (!parsed.success) return { ok: false, message: tr("usr.err") };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .neq("status", "pending")
    .select("id");
  if (error || !data?.length) return { ok: false, message: tr("usr.err") };
  revalidatePath("/admin/users");
  return { ok: true, message: tr("usr.done") };
}

/**
 * ADM-USR-1: account type, section / lab group (the batch follows the section)
 * and faculty link. One faculty record belongs to one account. RLS: users area.
 */
export async function updateUser(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const parsed = userEditForm.safeParse(
    formValues(form, ["id", "account_type", "section_id", "lab_group_id", "faculty_id"]),
  );
  if (!parsed.success) {
    const code = parsed.error.issues[0]?.message;
    return { ok: false, message: tr(code === "faculty" ? "usr.err.faculty" : "usr.err") };
  }
  const v = parsed.data;
  const supabase = await createClient();

  let batchId: string | null = null;
  if (v.section_id) {
    const { data: section } = await supabase
      .from("sections")
      .select("batch_id")
      .eq("id", v.section_id)
      .is("deleted_at", null)
      .maybeSingle();
    if (!section) return { ok: false, message: tr("usr.err") };
    batchId = section.batch_id;
  }
  if (v.lab_group_id) {
    const { data: lab } = await supabase
      .from("lab_groups")
      .select("section_id")
      .eq("id", v.lab_group_id)
      .is("deleted_at", null)
      .maybeSingle();
    if (lab?.section_id !== v.section_id) return { ok: false, message: tr("usr.err.lab") };
  }
  if (v.faculty_id) {
    const { data: taken } = await supabase
      .from("profiles")
      .select("id")
      .eq("faculty_id", v.faculty_id)
      .neq("id", v.id)
      .is("deleted_at", null)
      .limit(1);
    if (taken?.length) return { ok: false, message: tr("usr.err.facultyTaken") };
  }

  const { data, error } = await supabase
    .from("profiles")
    .update({
      account_type: v.account_type,
      // A student without a section keeps their batch (signed up before their
      // section was known); teachers and staff have none.
      ...(v.section_id || v.account_type !== "student" ? { batch_id: batchId } : {}),
      section_id: v.section_id,
      lab_group_id: v.lab_group_id,
      faculty_id: v.faculty_id,
    })
    .eq("id", v.id)
    .select("id");
  if (error || !data?.length) return { ok: false, message: tr("usr.err") };
  revalidatePath("/admin/users");
  return { ok: true, message: tr("usr.done") };
}
