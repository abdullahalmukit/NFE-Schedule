"use client";
/**
 * Quick access tiles on Home and Menu: the most used pages, one tap away.
 * A teacher gets Post in place of Attendance (attendance is a student's log).
 */
import { useRouter } from "next/navigation";
import { QuickGrid, type QuickTileProps } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";

export function QuickAccess({ teacher = false }: { teacher?: boolean }) {
  const { tr } = useStudent();
  const router = useRouter();
  const go = (href: string) => () => router.push(href);
  const items: QuickTileProps[] = [
    {
      icon: "routine",
      label: tr("rt.weekly"),
      tone: "accent",
      onClick: go("/routine?view=weekly"),
    },
    { icon: "rooms", label: tr("tab.rooms"), tone: "info", onClick: go("/rooms") },
    { icon: "academics", label: tr("tab.academics"), tone: "danger", onClick: go("/academics") },
    { icon: "contact", label: tr("dir.title"), tone: "warning", onClick: go("/faculty") },
    { icon: "users", label: tr("me.crList"), tone: "purple", onClick: go("/crs") },
    { icon: "notes", label: tr("me.notes"), tone: "danger", onClick: go("/notes") },
    teacher
      ? { icon: "plus", label: tr("ac.post"), tone: "accent", onClick: go("/post") }
      : { icon: "check", label: tr("me.attendance"), tone: "accent", onClick: go("/attendance") },
    { icon: "search", label: tr("rt.search"), tone: "info", onClick: go("/search") },
  ];
  return <QuickGrid items={items} />;
}
