import { z } from "zod";

/** A-13 Users (ADM-USR-1, AUTH-8): tabs, in order; pending first. */
export const USER_STATUSES = ["pending", "active", "alumni", "disabled"] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export function userTab(value: string | undefined): UserStatus {
  return (USER_STATUSES as readonly string[]).includes(value ?? "")
    ? (value as UserStatus)
    : "pending";
}

/** Approve or reject a pending account (rpc `review_signup`). */
export const signupReviewForm = z.object({
  id: z.string().uuid(),
  approve: z.enum(["1", "0"]).transform((v) => v === "1"),
});

/** Status of an account that is no longer pending. */
export const userStatusForm = z.object({
  id: z.string().uuid(),
  status: z.enum(["active", "alumni", "disabled"]),
});

const optionalId = z
  .string()
  .trim()
  .refine((v) => v === "" || z.string().uuid().safeParse(v).success, "id")
  .transform((v) => v || null);

/**
 * ADM-USR-1: change an account's type, class and faculty link. A student keeps
 * a section and lab group (no faculty link); a teacher needs a faculty record
 * (no section); staff has neither. The batch follows the section (server).
 */
export const userEditForm = z
  .object({
    id: z.string().uuid(),
    account_type: z.enum(["student", "faculty", "staff"]),
    section_id: optionalId,
    lab_group_id: optionalId,
    faculty_id: optionalId,
  })
  .superRefine((v, ctx) => {
    if (v.account_type === "faculty" && !v.faculty_id)
      ctx.addIssue({ code: "custom", path: ["faculty_id"], message: "faculty" });
    if (v.account_type === "student" && v.lab_group_id && !v.section_id)
      ctx.addIssue({ code: "custom", path: ["section_id"], message: "section" });
  })
  .transform((v) => {
    const student = v.account_type === "student";
    return {
      id: v.id,
      account_type: v.account_type,
      section_id: student ? v.section_id : null,
      lab_group_id: student ? v.lab_group_id : null,
      faculty_id: v.account_type === "faculty" ? v.faculty_id : null,
    };
  });
export type UserEdit = z.infer<typeof userEditForm>;

/** Search text safe for a PostgREST `or=(…ilike…)` filter: no commas, brackets or wildcards. */
export function userSearch(q: string | undefined): string {
  return (q ?? "")
    .replace(/[,()*%\\]/g, " ")
    .trim()
    .slice(0, 60);
}
