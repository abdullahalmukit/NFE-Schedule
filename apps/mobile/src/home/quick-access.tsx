import { router, type Href } from "expo-router";
import { t, type Locale } from "@nfe/core";
import { QuickGrid, type QuickTileProps } from "@nfe/ui/native";

/**
 * Quick access tiles on Home and Menu: the most used screens, one tap away.
 * A teacher gets Post in place of Attendance (attendance is a student's log).
 */
export function QuickAccess({ locale, teacher = false }: { locale: Locale; teacher?: boolean }) {
  const go = (href: Href) => () => router.push(href);
  const items: QuickTileProps[] = [
    {
      icon: "routine",
      label: t(locale, "rt.weekly"),
      tone: "accent",
      onPress: () => router.navigate({ pathname: "/routine", params: { view: "weekly" } }),
    },
    {
      icon: "rooms",
      label: t(locale, "tab.rooms"),
      tone: "info",
      onPress: () => router.navigate("/rooms"),
    },
    {
      icon: "academics",
      label: t(locale, "tab.academics"),
      tone: "danger",
      onPress: () => router.navigate("/academics"),
    },
    { icon: "contact", label: t(locale, "dir.title"), tone: "warning", onPress: go("/faculty") },
    { icon: "users", label: t(locale, "me.crList"), tone: "purple", onPress: go("/crs") },
    { icon: "notes", label: t(locale, "me.notes"), tone: "danger", onPress: go("/notes") },
    teacher
      ? { icon: "plus", label: t(locale, "ac.post"), tone: "accent", onPress: go("/post") }
      : {
          icon: "check",
          label: t(locale, "me.attendance"),
          tone: "accent",
          onPress: go("/attendance"),
        },
    { icon: "search", label: t(locale, "rt.search"), tone: "info", onPress: go("/search") },
  ];
  return <QuickGrid items={items} />;
}
