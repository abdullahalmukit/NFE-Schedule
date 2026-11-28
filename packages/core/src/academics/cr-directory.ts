import type { SectionCrRow } from "./feed";

export interface CrGroup<T extends SectionCrRow> {
  sectionId: string;
  /** "61-A" */
  label: string;
  crs: T[];
}

/**
 * Every current CR of every section, grouped by section (A–Z by label), for the
 * Menu CR list that all users can open. Same rules as `crsOf`: this semester's
 * CRs, or every unrevoked one when CR terms do not expire (`anySemester`).
 * Phones stay as the server sends them (filled for the viewer's own section).
 */
export function crDirectory<T extends SectionCrRow>(
  rows: readonly T[],
  semesterId: string | null,
  sectionLabel: (id: string) => string,
  anySemester = false,
): CrGroup<T>[] {
  const groups = new Map<string, T[]>();
  for (const r of rows) {
    if (r.deleted_at) continue;
    if (!anySemester && r.semester_id !== semesterId) continue;
    const list = groups.get(r.section_id) ?? [];
    if (!list.some((x) => x.user_id === r.user_id)) list.push(r);
    groups.set(r.section_id, list);
  }
  return [...groups.entries()]
    .map(([sectionId, crs]) => ({
      sectionId,
      label: sectionLabel(sectionId) || "—",
      crs: [...crs].sort((a, b) => (a.full_name ?? "").localeCompare(b.full_name ?? "")),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

/** Groups whose section label or a CR name contains `query` (case-insensitive). */
export function filterCrDirectory<T extends SectionCrRow>(
  groups: readonly CrGroup<T>[],
  query: string,
): CrGroup<T>[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...groups];
  return groups.flatMap((g) => {
    if (g.label.toLowerCase().includes(q)) return [g];
    const crs = g.crs.filter((c) => (c.full_name ?? "").toLowerCase().includes(q));
    return crs.length ? [{ ...g, crs }] : [];
  });
}

export interface CrBatch<T extends SectionCrRow> {
  /** Batch id; "" when the section's batch is unknown. */
  batchId: string;
  /** "61" */
  label: string;
  sections: CrGroup<T>[];
}

/**
 * The CR list by batch, then section (N-19): batches by code (numeric), each
 * with its sections A–Z. Search first with `filterCrDirectory`, then group.
 */
export function crDirectoryByBatch<T extends SectionCrRow>(
  groups: readonly CrGroup<T>[],
  batchOfSection: (sectionId: string) => string | null,
  batchLabel: (batchId: string) => string,
): CrBatch<T>[] {
  const byBatch = new Map<string, CrGroup<T>[]>();
  for (const g of groups) {
    const id = batchOfSection(g.sectionId) ?? "";
    byBatch.set(id, [...(byBatch.get(id) ?? []), g]);
  }
  return [...byBatch.entries()]
    .map(([batchId, sections]) => ({
      batchId,
      label: (batchId && batchLabel(batchId)) || "—",
      sections: [...sections].sort((a, b) =>
        a.label.localeCompare(b.label, undefined, { numeric: true }),
      ),
    }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}
