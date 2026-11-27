"use server";

import { appReleaseForm, firstIssue, releaseMinimumForm, type MessageKey } from "@nfe/core";
import { getAdminContext } from "@/lib/admin";
import { formValues, uuid, written, type ActionResult } from "@/lib/master-data";
import { createClient } from "@/lib/supabase/server";

const PATH = ["/admin/releases"];
const FIELDS = [
  "platform",
  "channel",
  "version_name",
  "version_code",
  "min_supported_code",
  "mandatory",
  "store_url",
  "download_path",
  "notes",
  "notes_bn",
] as const;

async function failed(code: string): Promise<ActionResult> {
  const { tr } = await getAdminContext();
  const key = `rel.err.${code}`;
  return {
    ok: false,
    message: tr(tr(key as MessageKey) === key ? "rel.err.generic" : (key as MessageKey)),
  };
}

/**
 * A-15 Add release (ADM-REL-1). The APK, if any, was already uploaded by the
 * browser to the public app-releases bucket; RLS checks the releases area.
 * Phones get the row on their next sync and compare build numbers (UPD-2).
 */
export async function createRelease(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const parsed = appReleaseForm.safeParse(formValues(form, FIELDS));
  if (!parsed.success) return failed(firstIssue(parsed.error));
  const supabase = await createClient();
  const result = await supabase.from("app_releases").insert(parsed.data).select("id");
  return written(result, "releases", PATH, "rel.saved", "rel.err.duplicate");
}

/** Raise or lower the minimum of a published release (APP_UPDATES.md §3 step 4). */
export async function setReleaseMinimum(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const parsed = releaseMinimumForm.safeParse(formValues(form, ["id", "min_supported_code"]));
  if (!parsed.success) return failed("minCode");
  const supabase = await createClient();
  const { data: row } = await supabase
    .from("app_releases")
    .select("version_code")
    .eq("id", parsed.data.id)
    .maybeSingle();
  if (row && parsed.data.min_supported_code > row.version_code) return failed("minCode");
  const result = await supabase
    .from("app_releases")
    .update({ min_supported_code: parsed.data.min_supported_code })
    .eq("id", parsed.data.id)
    .select("id");
  return written(result, "releases", PATH, "rel.minSaved");
}

/** Remove = `deleted_at` (synced rows are never hard-deleted); the APK file stays reachable. */
export async function removeRelease(
  _prev: ActionResult | null,
  form: FormData,
): Promise<ActionResult> {
  const id = String(form.get("id") ?? "");
  if (!uuid.test(id)) return { ok: false, message: "" };
  const supabase = await createClient();
  const result = await supabase
    .from("app_releases")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id)
    .is("deleted_at", null)
    .select("id");
  return written(result, "releases", PATH, "rel.removed");
}
