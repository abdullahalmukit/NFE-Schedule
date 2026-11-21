"use server";

import { revalidatePath } from "next/cache";
import { crAssignForm, crReviewForm, fill, type MessageKey } from "@nfe/core";
import { getAdminContext } from "@/lib/admin";
import { formValues, uuid } from "@/lib/master-data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "../_components/action-form";

const PATH = "/admin/cr-requests";

/** Server refusals → messages. The limit and duplicate texts come from the SQL functions. */
async function refusal(error: { message: string }): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const m = error.message;
  const key: MessageKey = /already has/i.test(m)
    ? "acr.err.full"
    : /already cr/i.test(m)
      ? "acr.err.already"
      : /not allowed/i.test(m)
        ? "md.noArea"
        : "acr.err.generic";
  return {
    ok: false,
    message: key === "md.noArea" ? fill(tr(key), { area: tr("admin.area.cr") }) : tr(key),
  };
}

/** CR-2: approve (refused at the section's limit) or reject, with an optional note to the student. */
export async function reviewRequest(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const parsed = crReviewForm.safeParse(formValues(form, ["id", "approve", "note"]));
  if (!parsed.success) return { ok: false, message: tr("acr.err.generic") };
  const supabase = await createClient();
  const { error } = await supabase.rpc("review_cr_request", {
    p_request: parsed.data.id,
    p_approve: parsed.data.approve,
    p_note: parsed.data.note ?? undefined,
  });
  if (error) return refusal(error);
  revalidatePath(PATH);
  return { ok: true, message: tr(parsed.data.approve ? "acr.approved" : "acr.rejected") };
}

/** CR-3: assign a found student, or an email that becomes CR at first sign-in. */
export async function assignCr(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const parsed = crAssignForm.safeParse(formValues(form, ["section_id", "user_id", "email"]));
  if (!parsed.success) {
    const code = parsed.error.issues[0]?.message;
    return {
      ok: false,
      message: tr(
        code === "email"
          ? "acr.err.email"
          : code === "person"
            ? "acr.err.person"
            : "acr.err.generic",
      ),
    };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("assign_cr", {
    p_section: parsed.data.section_id,
    p_user: parsed.data.user_id ?? undefined,
    p_email: parsed.data.email ?? undefined,
  });
  if (error) return refusal(error);
  revalidatePath(PATH);
  return { ok: true, message: tr("acr.assigned") };
}

/** CR-4: revoke a CR (kept with revoked_at; phones drop the CR on the next sync). */
export async function revokeCr(_prev: ActionResult | null, form: FormData): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) return { ok: false, message: "" };
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_cr", { p_assignment: id });
  if (error) return refusal(error);
  revalidatePath(PATH);
  return { ok: true, message: tr("acr.revoked") };
}
