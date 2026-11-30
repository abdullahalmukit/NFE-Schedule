import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { contrastRatio, mix } from "./color";
import { buildThemeCss } from "./css";
import { LOGO_SVG, WEB_LOGO_SVG, webLogoSvg } from "./logo";
import {
  COURSE_TONE_COUNT,
  courseTone,
  getTheme,
  GRADIENT_NAMES,
  gradientStops,
  ON_GRADIENT,
  resolveThemeName,
  toneColors,
  type ThemeName,
  type Tone,
} from "./theme";

const THEMES: ThemeName[] = ["dark", "light"];
const AA = 4.5;

describe("colour helpers", () => {
  it("mixes and measures contrast", () => {
    expect(mix("#000000", "#FFFFFF", 0.5)).toBe("#808080");
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 0);
  });
});

describe("theme", () => {
  it("follows the system and defaults to dark", () => {
    expect(resolveThemeName("system", "light")).toBe("light");
    expect(resolveThemeName("system", "dark")).toBe("dark");
    expect(resolveThemeName("system", null)).toBe("dark");
    expect(resolveThemeName("light", "dark")).toBe("light");
  });

  it("wraps course colours", () => {
    expect(COURSE_TONE_COUNT).toBe(6);
    expect(courseTone("dark", 7)).toEqual(courseTone("dark", 1));
    expect(courseTone("dark", -1)).toEqual(courseTone("dark", 5));
  });

  // NF-6 / DESIGN_SYSTEM §8: contrast AA in both themes.
  for (const name of THEMES) {
    const c = getTheme(name).color;
    it(`${name}: text colours pass AA`, () => {
      for (const bg of [c.bg, c.surface, c.surfaceRaised]) {
        expect(contrastRatio(c.text, bg)).toBeGreaterThanOrEqual(AA);
        expect(contrastRatio(c.textMuted, bg)).toBeGreaterThanOrEqual(AA);
      }
      expect(contrastRatio(c.onAccent, c.accent)).toBeGreaterThanOrEqual(AA);
    });

    it(`${name}: course colours pass AA`, () => {
      for (let i = 0; i < COURSE_TONE_COUNT; i++) {
        const t = courseTone(name, i);
        expect(contrastRatio(t.onFill, t.fill), `fill ${i}`).toBeGreaterThanOrEqual(AA);
        expect(contrastRatio(t.onTint, t.tint), `tint ${i}`).toBeGreaterThanOrEqual(AA);
        expect(contrastRatio(t.onFill, t.fill2), `fill2 ${i}`).toBeGreaterThanOrEqual(AA);
      }
    });

    it(`${name}: tone pills pass AA`, () => {
      const tones: Tone[] = ["neutral", "accent", "warning", "info", "danger", "purple"];
      for (const tone of tones) {
        const { bg, fg } = toneColors(name, tone);
        expect(contrastRatio(fg, bg), tone).toBeGreaterThanOrEqual(AA);
      }
    });
  }
});

describe("course palette", () => {
  it("has six different colours, the same in both themes", () => {
    const fills = Array.from({ length: COURSE_TONE_COUNT }, (_, i) => courseTone("dark", i).fill);
    expect(new Set(fills).size).toBe(6);
    expect(fills).toEqual(
      Array.from({ length: COURSE_TONE_COUNT }, (_, i) => courseTone("light", i).fill),
    );
  });
});

describe("gradients", () => {
  it("white text passes AA on every stop", () => {
    expect(GRADIENT_NAMES.length).toBeGreaterThan(3);
    for (const g of GRADIENT_NAMES) {
      for (const stop of gradientStops(g)) {
        expect(contrastRatio(ON_GRADIENT, stop), `${g} ${stop}`).toBeGreaterThanOrEqual(AA);
      }
    }
  });
});

describe("generated files", () => {
  it("theme.css is up to date (run: pnpm --filter @nfe/ui build:css)", () => {
    const file = readFileSync(fileURLToPath(new URL("./web/theme.css", import.meta.url)), "utf8");
    expect(file.replace(/\r\n/g, "\n")).toBe(buildThemeCss());
  });

  it("logo.svg is the one logo (run: pnpm --filter @nfe/ui build:assets)", () => {
    const file = readFileSync(
      fileURLToPath(new URL("../assets/logo.svg", import.meta.url)),
      "utf8",
    );
    expect(file).toBe(LOGO_SVG);
    // Ink rounded square + its soft light + three squares + leaf.
    expect(LOGO_SVG.match(/<rect/g)?.length).toBe(5);
    expect(LOGO_SVG.match(/<path/g)?.length).toBe(1);
  });

  it("web icon.svg is the web logo (run: pnpm --filter @nfe/ui build:assets)", () => {
    const file = readFileSync(
      fileURLToPath(new URL("../../../apps/web/app/icon.svg", import.meta.url)),
      "utf8",
    );
    expect(file).toBe(WEB_LOGO_SVG);
  });

  it("the full bleed web logo draws the design file's shapes", () => {
    const svg = webLogoSvg(0);
    expect(svg).toContain('viewBox="0 0 720 720"');
    expect(svg).toContain('<rect width="720" height="720" rx="0" fill="#14321F"/>');
    expect(svg).toContain('transform="translate(360 360) scale(0.85) translate(-360 -360)"');
    for (const [x, y] of [
      [184, 184],
      [184, 376],
      [376, 376],
    ])
      expect(svg).toContain(
        `<rect x="${x}" y="${y}" width="160" height="160" rx="36" fill="#F3F6F1"/>`,
      );
    expect(svg).toContain(
      '<path d="M376 344A160 160 0 0 1 536 184A160 160 0 0 1 376 344Z" fill="#5FD18A"/>',
    );
  });
});
