/**
 * Course colour (DESIGN_SYSTEM §6): an index into the course palette, which
 * `@nfe/ui` turns into colours (`courseTone`).
 *
 * - `courseColorIndex`: stable per course code (hash), for single items.
 * - `courseColorMap`: for one routine (a section's week) every course gets
 *   its own colour while colours last, so different courses look different.
 * - `colorSequence`: for an ordered list (a day), two items in a row never
 *   share a colour, even the same course twice.
 */

/** Colours in the course palette (`design/tokens.json` coursePalette.colors). */
export const COURSE_COLOR_COUNT = 6;

const norm = (code: string) => code.toUpperCase().replace(/\s+/g, "");

/** FNV-1a hash of the code (upper case, spaces removed) → 0 … count−1. */
export function courseColorIndex(code: string, count = COURSE_COLOR_COUNT): number {
  const key = norm(code);
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash % Math.max(1, count);
}

export type CourseColorMap = ReadonlyMap<string, number>;

/**
 * One colour per course for a set of codes (A–Z, each at its hash colour or
 * the next free one). Up to `count` courses all differ; beyond that colours
 * repeat. The same set always gives the same map.
 */
export function courseColorMap(
  codes: Iterable<string>,
  count = COURSE_COLOR_COUNT,
): Map<string, number> {
  const unique = [...new Set([...codes].map(norm).filter(Boolean))].sort();
  const used = new Set<number>();
  const out = new Map<string, number>();
  for (const code of unique) {
    let i = courseColorIndex(code, count);
    if (used.size < count) while (used.has(i)) i = (i + 1) % count;
    used.add(i);
    out.set(code, i);
  }
  return out;
}

/** The colour of `code` in `map`, else its hash colour. */
export function colorOf(map: CourseColorMap | undefined, code: string, count = COURSE_COLOR_COUNT) {
  return map?.get(norm(code)) ?? courseColorIndex(code, count);
}

/**
 * Colours for an ordered list of course codes (a day's classes): each course's
 * colour from `map` (built from the list when missing), but an item never has
 * the same colour as the one before it; a clash takes the next colour that
 * also differs from the following item's.
 */
export function colorSequence(
  codes: readonly string[],
  map?: CourseColorMap,
  count = COURSE_COLOR_COUNT,
): number[] {
  const m = map ?? courseColorMap(codes, count);
  const out: number[] = [];
  codes.forEach((code, k) => {
    const want = colorOf(m, code, count);
    const prev = out[k - 1];
    if (prev === undefined || want !== prev) {
      out.push(want);
      return;
    }
    const next = k + 1 < codes.length ? colorOf(m, codes[k + 1]!, count) : -1;
    let pick = want;
    for (let step = 1; step < count; step++) {
      const c = (want + step) % count;
      if (c !== prev && c !== next) {
        pick = c;
        break;
      }
    }
    out.push(pick);
  });
  return out;
}

/**
 * The colour map of one student's (or section's) routine: every course taught
 * to the section in any version, plus the student's extra courses. Home and
 * Routine use the same map, so a course keeps its colour on both.
 */
export function sectionColorMap(
  slots: readonly { section_id: string; course_id: string | null }[],
  student: { sectionId: string; extra?: readonly { course_id: string }[] } | null,
  codeOf: (courseId: string | null) => string,
  count = COURSE_COLOR_COUNT,
): Map<string, number> {
  if (!student) return new Map();
  const codes = slots
    .filter((s) => s.section_id === student.sectionId)
    .map((s) => codeOf(s.course_id));
  for (const x of student.extra ?? []) codes.push(codeOf(x.course_id));
  return courseColorMap(codes, count);
}
