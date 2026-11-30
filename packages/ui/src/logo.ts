/**
 * The one NFE Schedule logo: the app icon design from design/logo-sheet.png —
 * an Ink rounded square holding three light squares and a green leaf in a
 * 2×2 grid. The phone copies (mobile <Logo>, packages/ui/assets/logo.svg, app
 * icon, adaptive icon, splash) are built from LOGO_SVG; the web copies (web
 * <Logo>, favicon, PWA icons, push badge) from WEB_LOGO_SVG below.
 * The admin can replace it in the apps with `branding.logo_path`.
 */
import { tokens } from "./tokens";

/** Grid of the mark inside its own 100 × 100 box. */
const CELL = 44;
const GAP = 12;
const R = 12;
const FAR = CELL + GAP;
const SQUARES = [
  [0, 0],
  [0, FAR],
  [FAR, FAR],
] as const;
/** Leaf in the top-right cell: a lens from its bottom-left to its top-right corner. */
const LEAF = `M${FAR} ${CELL}A${CELL} ${CELL} 0 0 1 ${FAR + CELL} 0A${CELL} ${CELL} 0 0 1 ${FAR} ${CELL}Z`;

/** Mark size and corner radius relative to the logo (measured from the sheet's app icon, mark slightly enlarged). */
const MARK_SCALE = 0.54;
const CORNER = 23;
const OFFSET = (100 - 100 * MARK_SCALE) / 2;

/** The mark's shapes in its own 100 × 100 box. */
function markShapes(square: string, leaf: string): string {
  return [
    ...SQUARES.map(
      ([x, y]) =>
        `<rect x="${x}" y="${y}" width="${CELL}" height="${CELL}" rx="${R}" fill="${square}"/>`,
    ),
    `<path d="${LEAF}" fill="${leaf}"/>`,
  ].join("");
}

/**
 * The logo: 100 × 100 view box, transparent outside the rounded square; a soft
 * light from the top. `corner` 0 = full bleed (icons a launcher masks itself).
 */
export function logoSvg(corner: number = CORNER): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">`,
    `<defs><linearGradient id="nfe-logo-shine" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="${tokens.brand.ground}" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="${tokens.brand.ground}" stop-opacity="0"/>`,
    `</linearGradient></defs>`,
    `<rect width="100" height="100" rx="${corner}" fill="${tokens.brand.ink}"/>`,
    `<rect width="100" height="100" rx="${corner}" fill="url(#nfe-logo-shine)"/>`,
    `<g transform="translate(${OFFSET} ${OFFSET}) scale(${MARK_SCALE})">`,
    markShapes(tokens.brand.ground, tokens.brand.leafLight),
    `</g>`,
    `</svg>`,
  ].join("");
}

export const LOGO_SVG = logoSvg();

/** The mark alone filling its box (adaptive icon foreground, splash). */
export const LOGO_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${markShapes(tokens.brand.ground, tokens.brand.leafLight)}</svg>`;

/** The mark in one colour (Android notification icon: white on transparent). */
export const LOGO_MONO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${markShapes(tokens.brand.ground, tokens.brand.ground)}</svg>`;

/** `url(...)` value for CSS (web default logo). */
export const LOGO_CSS_URL = `url("data:image/svg+xml,${encodeURIComponent(LOGO_SVG)}")`;

// ---------------------------------------------------------------- web logo

/**
 * The web logo (Mukit's NFE_Schedule_Logo.svg, 2026-11-30): the same mark on
 * Ink, drawn smaller with wider gaps and no light. Used by every web copy —
 * the in-page <Logo> (theme.css), favicon, Apple touch icon, PWA icons and
 * the Web Push badge. The phone keeps LOGO_SVG.
 */
const WEB_BOX = 720;
const WEB_CELL = 160;
const WEB_GAP = 32;
const WEB_R = 36;
/** Top-left of the mark and the scale the file applies around the centre. */
const WEB_ORIGIN = 184;
const WEB_SCALE = 0.85;
/** Rounded corners of the in-page logo (same share as LOGO_SVG). */
const WEB_CORNER = (CORNER / 100) * WEB_BOX;

function webMarkShapes(square: string, leaf: string): string {
  const a = WEB_ORIGIN;
  const b = WEB_ORIGIN + WEB_CELL + WEB_GAP;
  const leafPath = `M${b} ${a + WEB_CELL}A${WEB_CELL} ${WEB_CELL} 0 0 1 ${b + WEB_CELL} ${a}A${WEB_CELL} ${WEB_CELL} 0 0 1 ${b} ${a + WEB_CELL}Z`;
  return [
    ...[
      [a, a],
      [a, b],
      [b, b],
    ].map(
      ([x, y]) =>
        `<rect x="${x}" y="${y}" width="${WEB_CELL}" height="${WEB_CELL}" rx="${WEB_R}" fill="${square}"/>`,
    ),
    `<path d="${leafPath}" fill="${leaf}"/>`,
  ].join("");
}

const webTransform = (scale: number) =>
  `translate(${WEB_BOX / 2} ${WEB_BOX / 2}) scale(${scale}) translate(-${WEB_BOX / 2} -${WEB_BOX / 2})`;

/** Width of the mark (three squares and the leaf) in the file, before the scale. */
const WEB_MARK = 2 * WEB_CELL + WEB_GAP;

/**
 * Home screen icons: the same logo zoomed in, the mark 56 % of the icon
 * instead of 42 % (Android launchers draw a web shortcut smaller on a white
 * plate; a bigger mark reads like the phone app). 56 % keeps the leaf tip
 * inside the 80 % safe circle of a maskable icon.
 */
export const WEB_ICON_SCALE = (0.56 * WEB_BOX) / WEB_MARK;

/**
 * The web logo; `corner` 0 = full bleed (exactly the file at the default
 * scale); `scale` zooms the mark around the centre (home screen icons).
 */
export function webLogoSvg(corner: number = WEB_CORNER, scale: number = WEB_SCALE): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WEB_BOX} ${WEB_BOX}">`,
    `<rect width="${WEB_BOX}" height="${WEB_BOX}" rx="${corner}" fill="${tokens.brand.ink}"/>`,
    `<g transform="${webTransform(scale)}">`,
    webMarkShapes(tokens.brand.ground, tokens.brand.leafLight),
    `</g>`,
    `</svg>`,
  ].join("");
}

export const WEB_LOGO_SVG = webLogoSvg();

/** The web mark in one colour, filling its box (Web Push badge: white on transparent). */
export const WEB_LOGO_MONO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${WEB_ORIGIN} ${WEB_ORIGIN} ${WEB_MARK} ${WEB_MARK}">${webMarkShapes(tokens.brand.ground, tokens.brand.ground)}</svg>`;

/** `url(...)` value for CSS (the web's default logo in theme.css). */
export const WEB_LOGO_CSS_URL = `url("data:image/svg+xml,${encodeURIComponent(WEB_LOGO_SVG)}")`;
