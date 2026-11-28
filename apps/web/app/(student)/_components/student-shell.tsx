"use client";
/**
 * The student pages' frame: a 480 px column, the "new version" banner and the
 * bottom nav from `nav.tabs`. Tabs whose web page is not built yet are left
 * out (web-student-pages adds them).
 */
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import type { NAV_TABS } from "@nfe/core";
import { BottomNav } from "@nfe/ui/web";
import { useSettings } from "@/lib/offline/use-local";
import { useStudent } from "@/lib/offline/student-context";
import { AppUpdates } from "./app-updates";

type NavTab = (typeof NAV_TABS)[number];
const PATHS: Partial<Record<NavTab, string>> = {
  home: "/",
  routine: "/routine",
  academics: "/academics",
  rooms: "/rooms",
  menu: "/menu",
};
/** Inner pages light up the tab they belong to. */
const SUB_PAGES: Partial<Record<NavTab, string[]>> = {
  routine: ["/course/", "/teacher/", "/search", "/changes", "/choose-class"],
  academics: ["/post", "/apply-cr"],
  rooms: ["/room/"],
  menu: [
    "/settings",
    "/profile",
    "/faculty",
    "/notes",
    "/attendance",
    "/extra-courses",
    "/notifications",
    "/crs",
  ],
};
const ICONS = {
  home: "home",
  routine: "routine",
  academics: "academics",
  rooms: "rooms",
  menu: "menu",
} as const;

export function StudentShell({ children }: { children: ReactNode }) {
  const { tr } = useStudent();
  const setting = useSettings();
  const router = useRouter();
  const pathname = usePathname();
  const tabs = setting("nav.tabs").filter((tab) => PATHS[tab]);
  const current =
    tabs.find((tab) => PATHS[tab] === pathname) ??
    tabs.find((tab) => SUB_PAGES[tab]?.some((p) => pathname.startsWith(p))) ??
    "home";

  return (
    <div className="relative mx-auto flex min-h-screen w-full max-w-[480px] flex-col">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 mx-auto h-64 max-w-[480px] opacity-25 blur-3xl"
        style={{ background: "var(--nfe-gradient-hero)" }}
      />
      <main className="flex flex-1 flex-col gap-5 px-4 pt-5 pb-24 *:animate-rise sm:px-5">
        <AppUpdates />
        {children}
      </main>
      {tabs.length > 1 ? (
        <div className="fixed inset-x-0 bottom-0 mx-auto w-full max-w-[480px] pb-[env(safe-area-inset-bottom)]">
          <BottomNav
            items={tabs.map((tab) => ({
              value: tab,
              label: tr(`tab.${tab}`),
              icon: ICONS[tab],
            }))}
            value={current}
            onChange={(tab) => router.push(PATHS[tab] ?? "/")}
          />
        </div>
      ) : null}
    </div>
  );
}
