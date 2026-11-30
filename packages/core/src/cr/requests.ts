/**
 * CR management (CR-1…CR-6, AC-3): the apply form (N-7), the admin review
 * and assign forms (A-10), feature switches, and how to reach a CR. The
 * server functions (`apply_for_cr`, `review_cr_request`, `assign_cr`,
 * `revoke_cr`) enforce the same rules; this module only offers what they accept.
 */
import { z } from "zod";
import type { SettingValue } from "../settings/schema";

export type CrPolicy = SettingValue<"cr.policy">;

export interface FeatureFlagRow {
  key: string;
  enabled: boolean;
  deleted_at?: string | null;
}

/** A feature is on unless its flag exists and is off (a missing flag keeps the safe default: on). */
export function featureOn(flags: readonly FeatureFlagRow[], key: string): boolean {
  const f = flags.find((x) => x.key === key);
  return !f || (f.enabled && !f.deleted_at);
}

/** What the apply screen may offer (CR-6). `null` = the whole feature is hidden. */
export function crApplyRules(
  policy: CrPolicy,
  flagOn: boolean,
): { open: boolean; anySection: boolean; requireMessage: boolean } | null {
  if (!flagOn) return null;
  return {
    open: policy.applications_open,
    anySection: policy.allow_any_section,
    requireMessage: policy.require_message,
  };
}

const uuid = z.string().uuid();
/** Required (CR-1): a CR's phone and email show in the CR list profile. */
const phone = z
  .string()
  .trim()
  .refine((v) => /^\+?[0-9][0-9 -]{5,18}[0-9]$/.test(v), "phone")
  .transform((v) => v.replace(/[ -]/g, ""));
const email = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), "email");

/** N-7 apply form; `requireMessage` from `cr.policy`. Error messages are codes. */
export function crApplyForm(requireMessage: boolean) {
  return z.object({
    section_id: uuid,
    message: z
      .string()
      .trim()
      .max(500, "long")
      .refine((v) => !requireMessage || v.length > 0, "message")
      .transform((v) => v || null),
    phone,
    email,
  });
}

/** Server hints from `apply_for_cr` → message codes (`cra.err.<code>`). */
export const CR_APPLY_HINTS = [
  "notMember",
  "closed",
  "ownSection",
  "message",
  "long",
  "already",
  "pending",
  "phone",
  "email",
  "student",
] as const;
export function crApplyError(hint: string | null | undefined): string {
  return (CR_APPLY_HINTS as readonly string[]).includes(hint ?? "") ? hint! : "generic";
}

export type RequestStatus = "pending" | "approved" | "rejected" | "withdrawn";

/** Admin review (A-10): approve or reject one request, optional note. */
export const crReviewForm = z.object({
  id: uuid,
  approve: z.enum(["1", "0"]).transform((v) => v === "1"),
  note: z
    .string()
    .trim()
    .max(300, "long")
    .optional()
    .transform((v) => v || null),
});

/** Admin assign (CR-3): a section and either a found user or an email (linked at first sign-in). */
export const crAssignForm = z
  .object({
    section_id: uuid,
    user_id: z
      .string()
      .trim()
      .refine((v) => v === "" || uuid.safeParse(v).success, "user")
      .optional()
      .transform((v) => v || null),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), "email")
      .optional()
      .transform((v) => v || null),
  })
  .refine((v) => v.user_id || v.email, { message: "person", path: ["email"] });

/** "Other section" flag on a request (A-10): asked for a section that is not the applicant's own. */
export function otherSection(requested: string, own: string | null | undefined): boolean {
  return Boolean(own) && requested !== own;
}

/** Country code for local numbers ("01711…") in WhatsApp links. DIU is in Bangladesh. */
export const DEFAULT_COUNTRY_CODE = "880";

/** Call, SMS and WhatsApp links for a CR's phone (AC-3 Contact); null when there is no usable number. */
export function contactLinks(
  phoneNumber: string | null | undefined,
  countryCode = DEFAULT_COUNTRY_CODE,
): { call: string; sms: string; whatsapp: string } | null {
  const raw = (phoneNumber ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  if (digits.length < 6) return null;
  const international = raw.startsWith("+")
    ? digits
    : digits.startsWith("0")
      ? // Local number: drop the trunk "0", add the country code (01711… → 8801711…).
        `${countryCode}${digits.slice(1)}`
      : digits;
  const tel = raw.startsWith("+") ? `+${digits}` : digits;
  return { call: `tel:${tel}`, sms: `sms:${tel}`, whatsapp: `https://wa.me/${international}` };
}
