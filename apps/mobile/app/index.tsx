import { Link, Redirect, router } from "expo-router";
import { RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fill, t, type MessageKey } from "@nfe/core";
import { Button, Card, InfoBanner, Logo, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { FreshnessLabel } from "../src/sync/freshness-label";
import { useSync } from "../src/sync/sync-provider";
import { useTables } from "../src/sync/use-tables";

/**
 * Home. Until the routine screens arrive (student-home, student-routine) it
 * shows who is looking: guest, pending (browsing) or signed-in account.
 */
export default function HomeScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const local = useTables(["class_slots", "batches", "sections", "lab_groups"]);

  if (auth.stage === "sign-in") return <Redirect href="/sign-in" />;
  if (auth.stage === "disabled") return <Redirect href="/pending" />;
  if (auth.stage === "pending" && !auth.browsingWhilePending) return <Redirect href="/pending" />;

  const tr = (key: MessageKey) => t(auth.locale, key);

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
  const nameOf = (
    table: "batches" | "sections" | "lab_groups",
    id: string | null | undefined,
    field: string,
  ) => String(local?.[table].find((r) => r.id === id)?.[field] ?? "");
  const myClass = profile?.section_id
    ? [
        `${nameOf("batches", profile.batch_id, "code")}-${nameOf("sections", profile.section_id, "name")}`,
        profile.lab_group_id
          ? fill(tr("onb.labShort"), { g: nameOf("lab_groups", profile.lab_group_id, "name") })
          : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : null;

  return (
    <ScrollView
      refreshControl={
        <RefreshControl
          refreshing={sync.syncing}
          onRefresh={() => void sync.refresh()}
          tintColor={theme.color.accent}
        />
      }
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        flexGrow: 1,
        gap: 24,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 20,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Logo size={48} />
        <View style={{ flex: 1 }}>
          <Text variant="title">{tr("app.name")}</Text>
          <Text variant="small" color="textMuted">
            {tr("app.tagline")}
          </Text>
        </View>
      </View>

      {auth.stage === "pending" ? (
        <InfoBanner
          icon="alert"
          tone="warning"
          title={tr("home.pending")}
          onPress={() => auth.setBrowsingWhilePending(false)}
        />
      ) : null}

      {auth.stage === "ready" && profile?.awaiting_routine && !profile.section_id ? (
        <InfoBanner
          icon="alert"
          tone="warning"
          title={tr("onb.waiting")}
          body={tr("onb.waitingBody")}
          onPress={() => router.push("/choose-class")}
        />
      ) : null}

      {myClass ? (
        <Card>
          <Text variant="caption" color="textMuted">
            {tr("onb.yourClass")}
          </Text>
          <Text variant="heading">{myClass}</Text>
          <Link href="/choose-class?change=1" style={{ marginTop: 8 }}>
            <Text variant="smallStrong" color="accent">
              {tr("onb.change")}
            </Text>
          </Link>
        </Card>
      ) : null}

      <Card>
        <Text color="textMuted">{tr("home.routineSoon")}</Text>
        <View style={{ marginTop: 8, gap: 2 }}>
          <FreshnessLabel />
          {local ? (
            <Text variant="caption" color="textMuted">
              {fill(tr("sync.localCount"), { n: local.class_slots.length })}
            </Text>
          ) : null}
        </View>
      </Card>

      {auth.stage === "guest" ? (
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {tr("home.guest")}
          </Text>
          <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {fill(tr("home.signedInAs"), { email: auth.profile?.email ?? "" })}
          </Text>
          <Button
            label={tr("auth.signOut")}
            variant="secondary"
            onPress={() => void auth.signOut()}
          />
        </View>
      )}

      {__DEV__ ? (
        <Link href="/dev/ui" style={{ alignSelf: "center", marginTop: "auto", padding: 12 }}>
          {/* Developer-only entry to the component gallery. */}
          <Text variant="smallStrong" color="accent">
            /dev/ui
          </Text>
        </Link>
      ) : null}
    </ScrollView>
  );
}
