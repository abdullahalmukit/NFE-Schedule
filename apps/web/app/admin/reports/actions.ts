"use server";

import { revalidatePath } from "next/cache";
import { reportStatusForm } from "@nfe/core";
import { getAdminContext } from "@/lib/admin";
import { formValues } from "@/lib/master-data";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "../_components/action-form";

/** ADM-REP-1: mark a report fixed or dismissed, or open it again (the server records who and when). */
export async function setReportStatus(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const parsed = reportStatusForm.safeParse(formValues(form, ["id", "status"]));
  if (!parsed.success) return { ok: false, message: tr("arp.err.generic") };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("issue_reports")
    .update({ status: parsed.data.status })
    .eq("id", parsed.data.id)
    .select("id");
  if (error || !data?.length) return { ok: false, message: tr("arp.err.generic") };
  revalidatePath("/admin/reports");
  revalidatePath("/admin");
  return { ok: true, message: tr(`arp.done.${parsed.data.status}`) };
}
