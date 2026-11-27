import { COURSE_TONE_COUNT, TONE_GRADIENT, type GradientName, type Tone } from "../theme";

/** Tailwind classes for a tone (soft background + coloured text). */
export const toneClass: Record<Tone, string> = {
  neutral: "bg-surface-raised text-text-muted",
  accent: "bg-accent-soft text-accent",
  warning: "bg-warning-soft text-warning",
  info: "bg-info-soft text-info",
  danger: "bg-danger-soft text-danger",
  purple: "bg-purple-soft text-purple",
};

/** CSS variables of course colour `index`; see css.ts. */
export function courseVars(index: number) {
  const i = ((Math.trunc(index) % COURSE_TONE_COUNT) + COURSE_TONE_COUNT) % COURSE_TONE_COUNT;
  return {
    fill: `var(--nfe-course-${i}-fill)`,
    fill2: `var(--nfe-course-${i}-fill-2)`,
    chip: `var(--nfe-course-${i}-chip)`,
    gradient: `linear-gradient(135deg, var(--nfe-course-${i}-fill), var(--nfe-course-${i}-fill-2))`,
    onFill: `var(--nfe-course-${i}-on-fill)`,
    tint: `var(--nfe-course-${i}-tint)`,
    onTint: `var(--nfe-course-${i}-on-tint)`,
  };
}

/** CSS background of a vibrant gradient (see css.ts). */
export function gradientBg(name: GradientName): string {
  return `var(--nfe-gradient-${name})`;
}

/** Gradient of a tone tile. */
export function toneGradient(tone: Tone): string {
  return gradientBg(TONE_GRADIENT[tone]);
}

/** Gradient for coloured headline text; theme colours, so it reads on both backgrounds. */
export const TEXT_GRADIENT =
  "linear-gradient(90deg, var(--nfe-accent), var(--nfe-info), var(--nfe-purple))";
