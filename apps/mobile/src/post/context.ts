import type { Locale } from "@nfe/core";
import type { RoutineLocal } from "../routine/use-routine-data";

/** What every N-6 form needs from the post screen. */
export interface PostContext {
  sectionId: string;
  role: "cr" | "faculty";
  userId: string;
  local: RoutineLocal;
  locale: Locale;
  today: string;
  startDay: number;
  dayNames: readonly string[];
  online: boolean;
  saving: boolean;
  /** Shows a validation message ("post.err.<code>"). */
  fail: (code: string) => void;
  /** Runs one insert or update; true when it worked (the screen shows the result). */
  send: (write: () => PromiseLike<{ error: { code?: string } | null }>) => Promise<boolean>;
}
