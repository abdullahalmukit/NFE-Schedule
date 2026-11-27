/** Menu → Edit (screen 7): what a user may change on their own profile. */
import { z } from "zod";

export const profileForm = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, { message: "prof.err.name" })
    .max(80, { message: "prof.err.name" }),
});

export type ProfileFormValues = z.infer<typeof profileForm>;
