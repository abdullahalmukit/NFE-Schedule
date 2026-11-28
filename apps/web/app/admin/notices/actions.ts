"use server";

import { revalidatePath } from "next/cache";
import {
  adminNoticeForm,
  fill,
  type AdminNoticeInput,
  type Json,
  type MessageKey,
} from "@nfe/core";
import { getAdminContext } from "@/lib/admin";
import { formValues, uuid, written } from "@/lib/master-data";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "../_components/action-form";

const PATH = ["/admin/notices"];
const FIELDS = [
  "scope",
  "show_in",
  "batch_id",
  "section_id",
  "lab_group_id",
  "course_id",
  "title",
  "body",
  "pinned",
  "expires_on",
] as const;

/** Today in Dhaka ("YYYY-MM-DD"), the admin panel's time zone. */
function todayDhaka(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
}

/**
 * A-11 (ADM-NT-1): post a department, batch, section, lab-group or course
 * notice. RLS checks the notices area; the insert trigger notifies the scope.
 */
export async function createNotice(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr, user } = await getAdminContext();
  const parsed = adminNoticeForm.safeParse(formValues(form, FIELDS));
  if (!parsed.success) {
    const key = `ant.err.${parsed.error.issues[0]?.message ?? "generic"}`;
    return {
      ok: false,
      message: tr(tr(key as MessageKey) === key ? "ant.err.generic" : (key as MessageKey)),
    };
  }
  const { expires_on, show_in, ...v } = parsed.data;
  if (show_in === "notification") return sendNotificationOnly(v, user.id, tr);
  if (expires_on && expires_on < todayDhaka()) return { ok: false, message: tr("ant.err.date") };

  const supabase = await createClient();
  let sectionId = v.section_id;
  if (v.scope === "lab_group" && v.lab_group_id) {
    // A lab-group notice belongs to the lab group's section (RLS and the student filter need it).
    const { data: group } = await supabase
      .from("lab_groups")
      .select("section_id")
      .eq("id", v.lab_group_id)
      .maybeSingle();
    if (!group) return { ok: false, message: tr("ant.err.labGroup") };
    sectionId = group.section_id;
  }
  const result = await supabase
    .from("notices")
    .insert({ ...v, section_id: sectionId, author_id: user.id, author_role: "admin" })
    .select("id");
  return written(result, "notices", PATH, "ant.saved");
}

/**
 * "Notifications only": no notice row (nothing on the Department tab), just
 * the same event the notice trigger would write, aimed at the same scope.
 * The caller's notices area is checked first; the event table has no insert
 * policy, so the service-role client writes it.
 */
async function sendNotificationOnly(
  v: Omit<AdminNoticeInput, "expires_on" | "show_in">,
  userId: string,
  tr: (key: MessageKey) => string,
): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: allowed } = await supabase.rpc("has_admin_area", { area: "notices" });
  if (!allowed)
    return { ok: false, message: fill(tr("md.noArea"), { area: tr("admin.area.notices") }) };
  let target: Record<string, unknown>;
  if (v.scope === "department") target = { all: true };
  else if (v.scope === "batch") target = { batch_ids: [v.batch_id] };
  else if (v.scope === "lab_group") target = { lab_group_ids: [v.lab_group_id] };
  else target = { section_ids: [v.section_id] };
  const { error } = await createAdminClient()
    .from("notification_events")
    .insert({
      kind: "notice",
      title: v.title,
      body: v.body,
      data: {},
      target: target as Json,
      created_by: userId,
    });
  if (error) return { ok: false, message: tr("ant.err.generic") };
  return { ok: true, message: tr("ant.sent") };
}

export async function setNoticePinned(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const id = String(form.get("id") ?? "");
  const pin = form.get("pin") === "1";
  if (!uuid.test(id)) return { ok: false, message: "" };
  const supabase = await createClient();
  const result = await supabase.from("notices").update({ pinned: pin }).eq("id", id).select("id");
  return written(result, "notices", PATH, pin ? "ant.pinnedDone" : "ant.unpinnedDone");
}

/**
 * Delete = `deleted_at` (synced rows are never hard-deleted); phones drop it on
 * the next sync. The row is not read back: once deleted, RLS hides another
 * author's notice, so the count of changed rows is checked instead.
 */
export async function deleteNotice(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) return { ok: false, message: "" };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("notices")
    .update({ deleted_at: new Date().toISOString() }, { count: "exact" })
    .eq("id", id)
    .is("deleted_at", null);
  if (error || !count) {
    return {
      ok: false,
      message: error
        ? tr("ant.err.generic")
        : fill(tr("md.noArea"), { area: tr("admin.area.notices") }),
    };
  }
  for (const p of PATH) revalidatePath(p);
  return { ok: true, message: tr("ant.deleted") };
}
