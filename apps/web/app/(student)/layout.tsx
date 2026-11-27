import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAppState } from "@/lib/app-state";
import { StudentProvider } from "@/lib/offline/student-context";
import { StudentShell } from "./_components/student-shell";

/**
 * Student pages (web + PWA): the same screens as the phone in a centred
 * 480 px column with the bottom nav (SCREENS.md). Data comes from the local
 * IndexedDB copy kept in sync in the browser (SYNC-5).
 */
export default async function StudentLayout({ children }: { children: ReactNode }) {
  const { stage, locale, user, overrides } = await getAppState();
  if (stage === "sign-in") redirect("/sign-in");
  if (stage === "disabled") redirect("/pending");
  return (
    <StudentProvider stage={stage} locale={locale} userId={user?.id ?? null} overrides={overrides}>
      <StudentShell>{children}</StudentShell>
    </StudentProvider>
  );
}
