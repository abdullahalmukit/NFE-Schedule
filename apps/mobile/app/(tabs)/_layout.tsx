import { Redirect, Tabs, router, type Href } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t, type NAV_TABS } from "@nfe/core";
import { BottomNav, useTheme } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { useSettings } from "../../src/settings/use-settings";

type Tab = (typeof NAV_TABS)[number];

/** Route name and path of each tab. */
const ROUTE: Record<Tab, { name: string; href: Href }> = {
  home: { name: "index", href: "/" },
  routine: { name: "routine", href: "/routine" },
  academics: { name: "academics", href: "/academics" },
  rooms: { name: "rooms", href: "/rooms" },
  menu: { name: "menu", href: "/menu" },
};

/**
 * Bottom tabs (mockups 2–7). Which tabs show and their order come from
 * `app_settings.nav.tabs`. Also the gate for every tab: who must sign in,
 * wait for approval or choose a class first.
 */
export default function TabsLayout() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();

  if (auth.stage === "sign-in") return <Redirect href="/sign-in" />;
  if (auth.stage === "disabled") return <Redirect href="/pending" />;
  if (auth.stage === "pending" && !auth.browsingWhilePending) return <Redirect href="/pending" />;
  // ONB-1: a signed-in student without a class chooses one first (unless their batch is not listed yet).
  const profile = auth.profile;
  if (
    auth.stage === "ready" &&
    profile?.account_type === "student" &&
    !profile.section_id &&
    !profile.awaiting_routine
  ) {
    return <Redirect href="/choose-class" />;
  }

  const tabs = setting("nav.tabs");
  return (
    <Tabs
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.color.bg } }}
      tabBar={({ state }) => {
        const route = state.routes[state.index]?.name;
        const current = tabs.find((tab) => ROUTE[tab].name === route) ?? "home";
        return (
          <BottomNav
            items={tabs.map((tab) => ({
              value: tab,
              label: t(auth.locale, `tab.${tab}`),
              icon: tab,
            }))}
            value={current}
            onChange={(tab) => router.navigate(ROUTE[tab].href)}
            bottomInset={insets.bottom}
          />
        );
      }}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="routine" />
      <Tabs.Screen name="academics" />
      <Tabs.Screen name="rooms" />
      <Tabs.Screen name="menu" />
    </Tabs>
  );
}
