"use server";

import { revalidatePath } from "next/cache";
import { signupReviewForm, userStatusForm } from "@nfe/core";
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
