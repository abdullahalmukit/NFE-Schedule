/** Cookie that keeps the desktop admin menu as an icon rail ("rail"); set by the admin shell. */
export const ADMIN_NAV_COOKIE = "nfe-admin-nav";

/** Link of an admin menu entry ("" = dashboard). */
export function adminHref(slug: string): string {
  return slug ? `/admin/${slug}` : "/admin";
}

/**
 * The menu link to mark for `path`: the longest link that is the path or a parent of it.
 * The dashboard is marked only on /admin itself.
 */
export function activeAdminHref(path: string, slugs: readonly string[]): string | null {
  let best: string | null = null;
  for (const slug of slugs) {
    const href = adminHref(slug);
    const hit = href === "/admin" ? path === href : path === href || path.startsWith(`${href}/`);
    if (hit && (!best || href.length > best.length)) best = href;
  }
  return best;
}
