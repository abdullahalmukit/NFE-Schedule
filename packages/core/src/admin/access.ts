import type { MessageKey } from "../i18n/en";
import { SETTINGS_PAGES } from "../settings/schema";

/** Permission areas the main admin can grant (same list as the database constraint). */
export const ADMIN_AREAS = [
  "routine",
  "courses",
  "faculty",
  "batches",
  "rooms",
  "notices",
  "cr",
  "calendar",
  "settings",
  "releases",
  "users",
  "reports",
] as const;

export type AdminArea = (typeof ADMIN_AREAS)[number];

export interface AdminAccess {
  isMain: boolean;
  areas: readonly string[];
}

export function isAdminArea(value: unknown): value is AdminArea {
  return typeof value === "string" && (ADMIN_AREAS as readonly string[]).includes(value);
}

/** Same rule as has_admin_area() in the database: the main admin has every area. */
export function hasArea(access: AdminAccess | null, area: AdminArea): boolean {
  return Boolean(access && (access.isMain || access.areas.includes(area)));
}

export function isAnyAdmin(access: AdminAccess | null): boolean {
  return Boolean(access && (access.isMain || access.areas.length > 0));
}

export interface AdminNavItem {
  /** Path under /admin ("" = dashboard; may hold a sub-path such as "routine/views"). */
  slug: string;
  label: MessageKey;
  /** Area needed to see the link (any one of a list); null = any admin. */
  area: AdminArea | readonly AdminArea[] | null;
  mainOnly?: boolean;
}

export type AdminNavGroupId =
  "overview" | "routine" | "masterData" | "people" | "communication" | "system";

export interface AdminNavGroup {
  id: AdminNavGroupId;
  /** Heading above the group in the side menu; none for the overview. */
  label: MessageKey | null;
  items: AdminNavItem[];
}

/** Side menu groups, in order (docs/SCREENS.md, admin panel). */
const NAV_GROUPS: readonly AdminNavGroup[] = [
  {
    id: "overview",
    label: null,
    items: [{ slug: "", label: "admin.nav.dashboard", area: null }],
  },
  {
    id: "routine",
    label: "admin.group.routine",
    items: [
      { slug: "routine", label: "admin.nav.routineVersions", area: "routine" },
      { slug: "routine/views", label: "rvw.title", area: "routine" },
      { slug: "routine/exceptions", label: "rex.title", area: "routine" },
    ],
  },
  {
    id: "masterData",
    label: "admin.group.masterData",
    items: [
      { slug: "courses", label: "admin.nav.courses", area: "courses" },
      { slug: "faculty", label: "admin.nav.faculty", area: "faculty" },
      { slug: "batches", label: "admin.nav.batches", area: "batches" },
      { slug: "rooms", label: "admin.nav.rooms", area: "rooms" },
    ],
  },
  {
    id: "people",
    label: "admin.group.people",
    items: [
      { slug: "users", label: "admin.nav.users", area: "users" },
      { slug: "cr-requests", label: "admin.nav.crRequests", area: "cr" },
      { slug: "admins", label: "admin.nav.admins", area: null, mainOnly: true },
    ],
  },
  {
    id: "communication",
    label: "admin.group.communication",
    items: [
      { slug: "notices", label: "admin.nav.notices", area: "notices" },
      { slug: "calendar", label: "admin.nav.calendar", area: "calendar" },
      { slug: "reports", label: "admin.nav.reports", area: "reports" },
    ],
  },
  {
    id: "system",
    label: "admin.group.system",
    items: [
      { slug: "releases", label: "admin.nav.releases", area: "releases" },
      // Settings holds pages of three areas (A-16 + semesters + calendar).
      { slug: "settings", label: "admin.nav.settings", area: ["settings", "routine", "calendar"] },
      { slug: "audit", label: "admin.nav.audit", area: null, mainOnly: true },
    ],
  },
];

/** Top-level admin sections (one per /admin/<section>), used by the section fallback page. */
export const ADMIN_NAV: readonly AdminNavItem[] = NAV_GROUPS.flatMap((g) => g.items).filter(
  (i) => i.slug !== "" && !i.slug.includes("/"),
);

export function canOpen(access: AdminAccess | null, item: AdminNavItem): boolean {
  if (!isAnyAdmin(access)) return false;
  if (item.mainOnly) return Boolean(access?.isMain);
  if (item.area === null) return true;
  const areas: readonly AdminArea[] = typeof item.area === "string" ? [item.area] : item.area;
  return areas.some((a) => hasArea(access, a));
}

/**
 * Side menu for this admin: links to areas they lack are hidden and empty groups
 * dropped (UI only — RLS still guards the data). Non-admins get nothing.
 */
export function adminNavGroups(access: AdminAccess | null): AdminNavGroup[] {
  if (!isAnyAdmin(access)) return [];
  return NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => canOpen(access, i)) })).filter(
    (g) => g.items.length > 0,
  );
}

export function findAdminNavItem(slug: string): AdminNavItem | undefined {
  return ADMIN_NAV.find((i) => i.slug === slug);
}

export interface SettingsMenuItem {
  slug: string;
  title: MessageKey;
  area: AdminArea;
  /** Pages that live outside /admin/settings (the calendar). */
  href?: string;
}

/** Side menu of Settings (A-16) and the area each page needs. */
export const SETTINGS_MENU: readonly SettingsMenuItem[] = [
  ...SETTINGS_PAGES.map((p) => ({ slug: p.slug, title: p.title, area: "settings" as const })),
  { slug: "semesters", title: "setp.semesters", area: "routine" },
  { slug: "calendar", title: "admin.nav.calendar", area: "calendar", href: "/admin/calendar" },
  { slug: "routine", title: "setp.routine", area: "settings" },
  { slug: "features", title: "setp.features", area: "settings" },
  { slug: "texts", title: "setp.texts", area: "settings" },
];

/** Settings pages this admin may open, with their links. */
export function settingsMenu(access: AdminAccess | null): (SettingsMenuItem & { href: string })[] {
  return SETTINGS_MENU.filter((m) => hasArea(access, m.area)).map((m) => ({
    ...m,
    href: m.href ?? `/admin/settings/${m.slug}`,
  }));
}
