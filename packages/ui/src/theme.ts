import { contrastRatio, mix } from "./color";
import { tokens } from "./tokens";

export type ThemeName = "dark" | "light";
/** User setting (ME-8): follow the system by default. */
export type ThemePreference = "system" | ThemeName;

export type ColorName = keyof typeof tokens.color.dark;
export type ThemeColors = Record<ColorName, string>;

/** Pill / icon tones shared by web and mobile components. */
export type Tone = "neutral" | "accent" | "warning" | "info" | "danger" | "purple";

export interface CourseTone {
  /** Card fill (routine class card). */
  fill: string;
  /** Second gradient stop: the fill blended into the next course colour. */
  fill2: string;
  onFill: string;
  /** Tinted tile on a surface (home time tile). */
  tint: string;
  onTint: string;
  /** Background of the teacher / room chips on the card. */
  chip: string;
}

const colors: Record<ThemeName, ThemeColors> = {
  dark: tokens.color.dark,
  light: tokens.color.light,
};

const coursePalette = tokens.color.coursePalette;
export const COURSE_TONE_COUNT = coursePalette.colors.length;

/**
 * Colours for course `index` (wraps around the palette). The card is the
 * palette colour a step darker (`cardShade`, same in both themes) shading
 * into a deeper tone of itself; its text is white or dark ink, whichever
 * contrasts more. Tints (Home time tiles) use the pure colour.
 */
export function courseTone(theme: ThemeName, index: number): CourseTone {
  const n = COURSE_TONE_COUNT;
  const i = ((Math.trunc(index) % n) + n) % n;
  const base = coursePalette.colors[i] ?? coursePalette.colors[0];
  // Cards: the palette colour a step darker, so it does not glare.
  const fill = mix(base, "#000000", coursePalette.cardShade);
  const white = coursePalette.inkLight;
  const ink = coursePalette.inkDark;
  const lightText = contrastRatio(white, fill) >= contrastRatio(ink, fill);
  const onFill = lightText ? white : ink;
  // Shade away from the text colour, so the second stop reads even better.
  const fill2 = mix(fill, lightText ? "#000000" : "#FFFFFF", 0.2);
  const chip = lightText ? "rgba(0,0,0,0.18)" : "rgba(255,255,255,0.4)";
  const c = colors[theme];
  if (theme === "dark") {
    return {
      fill,
      fill2,
      onFill,
      chip,
      tint: mix(base, c.surface, 0.6),
      onTint: mix(base, "#FFFFFF", 0.55),
    };
  }
  return {
    fill,
    fill2,
    onFill,
    chip,
    tint: mix(base, "#FFFFFF", 0.82),
    onTint: mix(base, "#000000", 0.45),
  };
}

export type GradientName = Exclude<keyof typeof tokens.gradient, "$comment">;
export const GRADIENT_NAMES = Object.keys(tokens.gradient).filter(
  (k) => k !== "$comment",
) as GradientName[];

/** Stops of a vibrant gradient (same in both themes; white text on top). */
export function gradientStops(name: GradientName): string[] {
  return [...tokens.gradient[name]];
}

/** Gradient of a tone's tile (quick access, menu). */
export const TONE_GRADIENT: Record<Tone, GradientName> = {
  neutral: "ocean",
  accent: "forest",
  warning: "amber",
  info: "ocean",
  danger: "sunset",
  purple: "berry",
};

/** Background / foreground pair for a tone. */
export function toneColors(theme: ThemeName, tone: Tone): { bg: string; fg: string } {
  const c = colors[theme];
  switch (tone) {
    case "accent":
      return { bg: c.accentSoft, fg: c.accent };
    case "warning":
      return { bg: c.warningSoft, fg: c.warning };
    case "info":
      return { bg: c.infoSoft, fg: c.info };
    case "danger":
      return { bg: c.dangerSoft, fg: c.danger };
    case "purple":
      return { bg: c.purpleSoft, fg: c.purple };
    default:
      return { bg: c.surfaceRaised, fg: c.textMuted };
  }
}

/** Unknown system scheme falls back to dark, the default look of the mockups. */
export function resolveThemeName(
  preference: ThemePreference,
  system: string | null | undefined,
): ThemeName {
  if (preference !== "system") return preference;
  return system === "light" ? "light" : "dark";
}

export function getTheme(name: ThemeName) {
  return {
    name,
    color: colors[name],
    radius: tokens.radius,
    space: tokens.space,
    size: tokens.size,
    layout: tokens.layout,
    motion: tokens.motion,
  };
}

export type Theme = ReturnType<typeof getTheme>;

/** Text and icons on the vibrant gradients (AA on every stop, see theme.test.ts). */
export const ON_GRADIENT = "#FFFFFF";
