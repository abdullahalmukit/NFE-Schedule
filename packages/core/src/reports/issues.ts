/**
 * Issue reports (ME-6, ADM-REP-1): "Report wrong information" on a class
 * (N-3) and the admin Reports page (A-14). The insert policy on
 * `issue_reports` applies the same switches and limits; this module only
 * offers what it accepts.
 */
import { z } from "zod";
import { featureOn, type FeatureFlagRow } from "../cr/requests";
import type { RoutineEntry } from "../routine/compute";
import type { SettingValue } from "../settings/schema";

export const ISSUE_KINDS = [
  "wrong_room",
  "wrong_time",
  "wrong_teacher",
  "missing_class",
  "other",
] as const;
export type IssueKind = (typeof ISSUE_KINDS)[number];

export const REPORT_STATUSES = ["open", "fixed", "dismissed"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

/** Longest message the server accepts. */
export const REPORT_MESSAGE_MAX = 500;

/** Reporting is offered when the `report_issue` flag and `support.report_issue_enabled` are on. */
export function reportsOn(
  flags: readonly FeatureFlagRow[],
  support: SettingValue<"support">,
): boolean {
  return featureOn(flags, "report_issue") && support.report_issue_enabled;
}

/** The form on the class sheet. "Other" needs a few words; error messages are codes. */
export const issueReportForm = z
  .object({
    kind: z.enum(ISSUE_KINDS, { message: "kind" }),
    message: z
      .string()
      .trim()
      .max(REPORT_MESSAGE_MAX, "long")
      .transform((v) => v || null),
  })
  .refine((v) => v.kind !== "other" || v.message, { message: "message", path: ["message"] });
export type IssueReportInput = z.output<typeof issueReportForm>;

/** The `issue_reports` row for one class on one date (makeup classes carry their exception). */
export function issueReportRow(
  userId: string,
  entry: Pick<RoutineEntry, "classSlotId" | "exceptionId">,
  date: string,
  input: IssueReportInput,
) {
  return {
    user_id: userId,
    class_slot_id: entry.classSlotId,
    exception_id: entry.exceptionId,
    class_date: date,
    kind: input.kind,
    message: input.message,
  };
}

/** A class can be reported when it points at a class slot or an exception. */
export function canReport(entry: Pick<RoutineEntry, "classSlotId" | "exceptionId">): boolean {
  return Boolean(entry.classSlotId || entry.exceptionId);
}

/** Server refusal → message code (`rep.err.<code>`). */
export function reportError(error: { code?: string; message?: string } | null): string {
  if (!error) return "generic";
  if (error.code === "23505") return "already";
  if (error.code === "42501" || /row-level security/i.test(error.message ?? "")) return "off";
  return "generic";
}

/** Admin status change (A-14). */
export const reportStatusForm = z.object({
  id: z.string().uuid(),
  status: z.enum(REPORT_STATUSES),
});

/** `?a=1&b=2` from the pairs whose value is set. */
function query(pairs: readonly (readonly [string, string | null])[]): string {
  const q = pairs
    .filter((p): p is readonly [string, string] => Boolean(p[1]))
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join("&");
  return q ? `?${q}` : "";
}

/** Where an admin fixes what a report points at. */
export function reportLinks(r: {
  versionId: string | null;
  versionStatus: string | null;
  classSlotId: string | null;
  batchCode: string | null;
  sectionName: string | null;
  sectionId: string | null;
  date: string | null;
  today: string;
}): { version: string | null; editor: string | null; exception: string | null } {
  const base = r.versionId ? `/admin/routine/versions/${r.versionId}` : null;
  const where = [
    ["batch", r.batchCode],
    ["section", r.sectionName],
  ] as const;
  const editor =
    base && r.versionStatus === "draft"
      ? `${base}/edit${query([...where, ["edit", r.classSlotId]])}`
      : null;
  const exception =
    r.sectionId && r.date && r.date >= r.today
      ? `/admin/routine/exceptions${query([
          ["section", r.sectionId],
          ["date", r.date],
        ])}`
      : null;
  return { version: base ? `${base}${query(where)}` : null, editor, exception };
}
