import { describe, expect, it } from "vitest";
import { splitLinks } from "../src/notifications/inbox";

describe("splitLinks", () => {
  it("finds http and www links and leaves sentence punctuation out", () => {
    expect(splitLinks("Form: https://forms.gle/abc. Or www.diu.edu.bd")).toEqual([
      { text: "Form: " },
      { text: "https://forms.gle/abc", url: "https://forms.gle/abc" },
      { text: ". Or " },
      { text: "www.diu.edu.bd", url: "https://www.diu.edu.bd" },
    ]);
  });
  it("returns plain text unchanged", () => {
    expect(splitLinks("No link here")).toEqual([{ text: "No link here" }]);
  });
});
