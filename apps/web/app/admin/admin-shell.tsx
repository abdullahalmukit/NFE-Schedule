"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { IconName } from "@nfe/ui";
import {
  AdminSidebar,
  AdminTopBar,
  Icon,
  type AdminSidebarAction,
  type AdminSidebarGroup,
} from "@nfe/ui/web";
import { activeAdminHref, ADMIN_NAV_COOKIE, adminHref } from "@/lib/admin-nav";
import { signOut } from "../actions";

export interface AdminShellGroup {
  label: string | null;
  items: { slug: string; label: string }[];
}

export interface AdminShellLabels {
  appName: string;
  area: string;
  nav: string;
  breadcrumb: string;
  openMenu: string;
  closeMenu: string;
  collapse: string;
  expand: string;
  backToApp: string;
  signOut: string;
}

export interface AdminShellProps {
  groups: AdminShellGroup[];
  labels: AdminShellLabels;
  user: string;
  initialCollapsed: boolean;
  children: ReactNode;
}

const ICONS: Record<string, IconName> = {
  "": "dashboard",
  routine: "routine",
  "routine/views": "table",
  "routine/exceptions": "clock",
  courses: "book",
  faculty: "contact",
  batches: "layers",
  rooms: "rooms",
  users: "users",
  "cr-requests": "academics",
  admins: "shield",
  notices: "megaphone",
  calendar: "calendar",
  reports: "flag",
  releases: "smartphone",
  settings: "settings",
  audit: "history",
};

/** Admin panel frame: side menu (icon rail when collapsed, drawer on small screens) and top bar. */
export function AdminShell({ groups, labels, user, initialCollapsed, children }: AdminShellProps) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawer, setDrawer] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const active = activeAdminHref(
    path,
    groups.flatMap((g) => g.items.map((i) => i.slug)),
  );
  const sidebarGroups: AdminSidebarGroup[] = groups.map((g) => ({
    label: g.label ?? undefined,
    items: g.items.map((i) => ({
      href: adminHref(i.slug),
      label: i.label,
      icon: ICONS[i.slug] ?? "grid",
      active: adminHref(i.slug) === active,
    })),
  }));

  const current = groups
    .flatMap((g) => g.items.map((i) => ({ group: g.label, item: i })))
    .find((x) => adminHref(x.item.slug) === active);
  const trail = current
    ? [...(current.group ? [current.group] : []), current.item.label]
    : [labels.area];

  // Close the drawer after navigating, and on Escape; lock page scroll while it is open.
  useEffect(() => setDrawer(false), [path]);
  useEffect(() => {
    if (!drawer) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [drawer]);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = next
      ? `${ADMIN_NAV_COOKIE}=rail; path=/admin; max-age=31536000; samesite=lax`
      : `${ADMIN_NAV_COOKIE}=; path=/admin; max-age=0; samesite=lax`;
  }

  const back: AdminSidebarAction = { label: labels.backToApp, icon: "home", href: "/" };
  const brand = { appName: labels.appName, areaLabel: labels.area, navLabel: labels.nav };

  return (
    <div className="flex min-h-screen">
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-border transition-[width] duration-200 lg:block ${
          collapsed ? "w-[76px]" : "w-64"
        }`}
      >
        <AdminSidebar
          {...brand}
          groups={sidebarGroups}
          collapsed={collapsed}
          linkComponent={Link}
          footer={[
            back,
            {
              label: collapsed ? labels.expand : labels.collapse,
              icon: collapsed ? "sidebarOpen" : "sidebarClose",
              onClick: toggleCollapsed,
            },
          ]}
        />
      </aside>

      {drawer ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={labels.nav}
          className="fixed inset-0 z-50 lg:hidden"
        >
          <button
            type="button"
            tabIndex={-1}
            aria-label={labels.closeMenu}
            onClick={() => setDrawer(false)}
            className="absolute inset-0 h-full w-full bg-bg/70 backdrop-blur-sm"
          />
          <div className="absolute inset-y-0 left-0 w-80 max-w-[88vw] animate-pop border-r border-border shadow-card">
            <AdminSidebar
              {...brand}
              groups={sidebarGroups}
              linkComponent={Link}
              onNavigate={() => setDrawer(false)}
              footer={[back]}
              headerAction={
                <button
                  ref={closeRef}
                  type="button"
                  aria-label={labels.closeMenu}
                  onClick={() => setDrawer(false)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text-muted hover:bg-surface-raised hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <Icon name="close" size={20} />
                </button>
              }
            />
          </div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminTopBar
          trail={trail}
          trailLabel={labels.breadcrumb}
          user={user}
          leading={
            <button
              type="button"
              aria-label={labels.openMenu}
              aria-expanded={drawer}
              onClick={() => setDrawer(true)}
              className="-ml-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-text hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent lg:hidden"
            >
              <Icon name="menu" size={22} />
            </button>
          }
          actions={
            <form action={signOut}>
              <button
                type="submit"
                title={labels.signOut}
                className="inline-flex h-10 items-center gap-2 rounded-xl px-3 font-body text-small font-semibold text-text-muted hover:bg-surface hover:text-text focus-visible:outline-2 focus-visible:outline-accent"
              >
                <Icon name="logOut" size={18} />
                <span className="sr-only md:not-sr-only">{labels.signOut}</span>
              </button>
            </form>
          }
        />
        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
