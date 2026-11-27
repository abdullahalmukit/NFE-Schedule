import type { Names } from "../routine/local";

export interface ClassParts {
  /** Batch code, "61". */
  batch: string;
  /** Section name without the batch, "A". */
  section: string;
  /** Lab group, "A1", or "". */
  lab: string;
}

/** Batch, section and lab group of a student's class, for profile lines. */
export function classParts(
  names: Pick<Names, "batch" | "section" | "labGroup" | "batchOfSection">,
  own: { sectionId: string; labGroupId: string | null; batchId?: string | null } | null,
): ClassParts | null {
  if (!own) return null;
  const batch = names.batch(own.batchId ?? names.batchOfSection(own.sectionId));
  const label = names.section(own.sectionId);
  const section = batch && label.startsWith(`${batch}-`) ? label.slice(batch.length + 1) : label;
  return { batch, section, lab: own.labGroupId ? names.labGroup(own.labGroupId) : "" };
}
