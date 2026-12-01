import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";
import type { ReactNode } from "react";
import { adminNavGroups } from "@nfe/core";
import { Card, Logo } from "@nfe/ui/web";
import { getAdminContext } from "@/lib/admin";
import { ADMIN_NAV_COOKIE } from "@/lib/admin-nav";
import { AdminShell } from "./admin-shell";

export const metadata: Metadata = { title: "Admin · NFE Schedule" };

/** Admin panel shell: side menu with only the areas this admin holds, top bar, page. */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  const { access, tr, user } = await getAdminContext();

  if (!access) {
    return (
      <main className="mx-auto flex min-h-screen max-w-[480px] flex-col justify-center gap-6 px-5">
        <Logo size={56} />
        <Card>
          <h1 className="font-display text-title font-bold">{tr("admin.noAccess.title")}</h1>
          <p className="mt-2 font-body text-body text-text-muted">{tr("admin.noAccess.body")}</p>
        </Card>
        <Link href="/" className="font-body text-small font-semibold text-accent">
          {tr("admin.backToApp")}
        </Link>
      </main>
    );
  }

  const groups = adminNavGroups(access).map((g) => ({
    label: g.label ? tr(g.label) : null,
    items: g.items.map((i) => ({ slug: i.slug, label: tr(i.label) })),
  }));
  const collapsed = (await cookies()).get(ADMIN_NAV_COOKIE)?.value === "rail";

  return (
    <AdminShell
      groups={groups}
      user={user.fullName ?? user.email}
      initialCollapsed={collapsed}
      labels={{
        appName: tr("app.name"),
        area: tr("admin.title"),
        nav: tr("admin.navLabel"),
        breadcrumb: tr("admin.breadcrumb"),
        openMenu: tr("admin.openMenu"),
        closeMenu: tr("admin.closeMenu"),
        collapse: tr("admin.collapseMenu"),
        expand: tr("admin.expandMenu"),
        backToApp: tr("admin.backToApp"),
        signOut: tr("auth.signOut"),
      }}
    >
      {children}
    </AdminShell>
  );
}
