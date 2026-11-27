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

/** Search text safe for a PostgREST `or=(…ilike…)` filter: no commas, brackets or wildcards. */
export function userSearch(q: string | undefined): string {
  return (q ?? "")
    .replace(/[,()*%\\]/g, " ")
    .trim()
    .slice(0, 60);
}
