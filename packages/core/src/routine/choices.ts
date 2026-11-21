/**
 * "Choose your class" (ONB-1, screen 1): batch → section → lab group chips
 * from the synced reference data. Nothing is typed.
 */

interface BatchRow {
  id: string;
  code: string;
  status: string;
  deleted_at?: string | null;
}
interface SectionRow {
  id: string;
  batch_id: string;
  name: string;
  status: string;
  deleted_at?: string | null;
}
interface LabGroupRow {
  id: string;
  section_id: string;
  name: string;
  status: string;
  deleted_at?: string | null;
}

export interface ClassChoices {
  batches: { id: string; code: string }[];
  sections: { id: string; name: string }[];
  labGroups: { id: string; name: string }[];
  /** A section with lab groups needs one chosen before saving. */
  canSave: boolean;
}

const usable = (r: { status: string; deleted_at?: string | null }) =>
  r.status === "active" && !r.deleted_at;

/** Chips for the current choice; batches newest first, then A–Z. */
export function classChoices(
  data: {
    batches: readonly BatchRow[];
    sections: readonly SectionRow[];
    labGroups: readonly LabGroupRow[];
  },
  chosen: { batchId: string | null; sectionId: string | null; labGroupId: string | null },
): ClassChoices {
  const sectionsOf = (batchId: string) =>
    data.sections
      .filter((s) => s.batch_id === batchId && usable(s))
      .sort((a, b) => a.name.localeCompare(b.name));
  const batches = data.batches
    .filter((b) => usable(b) && sectionsOf(b.id).length > 0)
    .sort((a, b) => b.code.localeCompare(a.code, undefined, { numeric: true }))
    .map((b) => ({ id: b.id, code: b.code }));
  const sections = chosen.batchId
    ? sectionsOf(chosen.batchId).map((s) => ({ id: s.id, name: s.name }))
    : [];
  const sectionOk = sections.some((s) => s.id === chosen.sectionId);
  const labGroups = sectionOk
    ? data.labGroups
        .filter((g) => g.section_id === chosen.sectionId && usable(g))
        .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
        .map((g) => ({ id: g.id, name: g.name }))
    : [];
  const canSave =
    sectionOk && (labGroups.length === 0 || labGroups.some((g) => g.id === chosen.labGroupId));
  return { batches, sections, labGroups, canSave };
}
