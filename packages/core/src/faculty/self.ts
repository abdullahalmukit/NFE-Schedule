/**
 * FAC-3 a teacher edits their own contact details and consultation hours
 * (the database guard keeps name, initial, email, status and photo for the
 * faculty area). Error messages are codes (`fp.err.<code>`).
 */
import { z } from "zod";
import { normalizePhone } from "../master/normalize";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, "long")
    .transform((v) => v || null);

export const facultySelfForm = z
  .object({
    phone: z
      .string()
      .transform(normalizePhone)
      .refine((v) => v === "" || /^\+?\d{6,15}$/.test(v), "phone")
      .transform((v) => v || null),
    office_room: optionalText(60),
    consultation_hours: optionalText(300),
    show_email: z.boolean(),
    show_phone: z.boolean(),
    show_office_room: z.boolean(),
  })
  .transform(({ show_email, show_phone, show_office_room, ...f }) => ({
    ...f,
    contact_visibility: { email: show_email, phone: show_phone, office_room: show_office_room },
  }));

export type FacultySelfInput = z.input<typeof facultySelfForm>;

/** The edit form's starting values from the teacher's own `faculty` row. */
export function facultySelfValues(row: Record<string, unknown> | null): FacultySelfInput {
  const vis = (row?.contact_visibility ?? {}) as Record<string, unknown>;
  const s = (v: unknown) => (typeof v === "string" ? v : "");
  return {
    phone: s(row?.phone),
    office_room: s(row?.office_room),
    consultation_hours: s(row?.consultation_hours),
    show_email: vis.email !== false,
    show_phone: vis.phone === true,
    show_office_room: vis.office_room !== false,
  };
}
