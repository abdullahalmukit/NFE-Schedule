import { describe, expect, it } from "vitest";
import { classChoices } from "../src/routine/choices";

const data = {
  batches: [
    { id: "b262", code: "262", status: "active" },
    { id: "b263", code: "263", status: "active" },
    { id: "b223", code: "223", status: "graduated" },
    { id: "b999", code: "999", status: "active" }, // no sections
  ],
  sections: [
    { id: "s263b", batch_id: "b263", name: "B", status: "active" },
    { id: "s263a", batch_id: "b263", name: "A", status: "active" },
    { id: "s263z", batch_id: "b263", name: "Z", status: "archived" },
    { id: "s262a", batch_id: "b262", name: "A", status: "active" },
    { id: "s223a", batch_id: "b223", name: "A", status: "active" },
  ],
  labGroups: [
    { id: "g2", section_id: "s263a", name: "A2", status: "active" },
    { id: "g1", section_id: "s263a", name: "A1", status: "active" },
    { id: "gx", section_id: "s263a", name: "A3", status: "active", deleted_at: "2026-11-01" },
  ],
};

describe("choose your class (ONB-1)", () => {
  it("lists active batches with sections, newest first", () => {
    const c = classChoices(data, { batchId: null, sectionId: null, labGroupId: null });
    expect(c.batches.map((b) => b.code)).toEqual(["263", "262"]);
    expect(c.sections).toEqual([]);
    expect(c.canSave).toBe(false);
  });

  it("shows the sections and lab groups of the choice", () => {
    const c = classChoices(data, { batchId: "b263", sectionId: "s263a", labGroupId: null });
    expect(c.sections.map((s) => s.name)).toEqual(["A", "B"]);
    expect(c.labGroups.map((g) => g.name)).toEqual(["A1", "A2"]);
    expect(c.canSave).toBe(false); // a lab group is needed
    expect(
      classChoices(data, { batchId: "b263", sectionId: "s263a", labGroupId: "g1" }).canSave,
    ).toBe(true);
  });

  it("saves a section without lab groups and ignores a section of another batch", () => {
    expect(
      classChoices(data, { batchId: "b262", sectionId: "s262a", labGroupId: null }).canSave,
    ).toBe(true);
    const wrong = classChoices(data, { batchId: "b262", sectionId: "s263a", labGroupId: "g1" });
    expect(wrong).toMatchObject({ labGroups: [], canSave: false });
  });
});
