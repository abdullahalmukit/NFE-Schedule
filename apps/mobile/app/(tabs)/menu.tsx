import { router } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { crApplyRules, featureOn, fill, localDigits, t, type MessageKey } from "@nfe/core";
import {
  Avatar,
  Button,
  Card,
  MenuTile,
  SettingsGroup,
  SettingsRow,
  Text,
  useTheme,
} from "@nfe/ui/native";
import { CrContactSheet } from "../../src/academics/cr-contact-sheet";
import { useAuth } from "../../src/auth/auth-provider";
import { useReminderChoice } from "../../src/reminders/use-reminder-choice";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";

/**
 * Screen 7 — Menu: profile card (Edit → name), tiles (faculty directory, CR
 * list, notes, attendance), "My schedule" (extra courses N-10, change class,
 * calendar), reminders and Settings (N-14), then Apply as CR, My CR sections,
 * language, theme, about. Calendar and reminders open Settings, where they
 * are set (NT-4, ME-4).
 */
export default function MenuTab() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();
  const reminders = useReminderChoice();
  const local = useRoutineData();
  const [crsOpen, setCrsOpen] = useState(false);
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const n = local.names;
  const profile = auth.stage === "ready" ? auth.profile : null;
  const guest = auth.stage === "guest";
  const student = profile?.account_type === "student";
  const canApply =
    student && crApplyRules(setting("cr.policy"), featureOn(local.flags, "cr_apply")) !== null;
  const home = setting("department");

  const own = local.own;
  const classLine = own
    ? [
        n.section(own.sectionId),
        own.labGroupId ? fill(tr("onb.labShort"), { g: n.labGroup(own.labGroupId) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const ownCrs = own ? local.sectionCrs.filter((c) => c.section_id === own.sectionId) : [];
  const myCrSections = profile
    ? local.sectionCrs.filter((c) => c.user_id === auth.session?.user.id)
    : [];
  const extraCount = local.extra.length;

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 20,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: 24,
      }}
    >
      <Card>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
          <Avatar size={64} label={profile?.full_name ?? undefined} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="heading" numberOfLines={1} header>
              {guest
                ? tr("home.guestName")
                : profile?.full_name || (profile?.email ?? tr("home.guestName"))}
            </Text>
            <Text color="textMuted" numberOfLines={1}>
              {locale === "bn" ? home.name_bn : home.name_en}
            </Text>
            {classLine ? (
              <Text variant="bodyStrong" color="accent" numberOfLines={1}>
                {classLine}
              </Text>
            ) : null}
          </View>
          {profile ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={12}
              onPress={() => router.push("/profile")}
            >
              <Text variant="bodyStrong" color="accent">
                {tr("me.edit")}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {guest ? (
          <View style={{ gap: 12, marginTop: 16 }}>
            <Text variant="small" color="textMuted">
              {tr("home.guest")}
            </Text>
            <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
          </View>
        ) : null}
      </Card>

      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <MenuTile
            icon="contact"
            label={tr("dir.title")}
            tone="warning"
            onPress={() => router.push("/faculty")}
          />
          <MenuTile
            icon="users"
            label={tr("me.crList")}
            tone="accent"
            onPress={() =>
              own && ownCrs.length ? setCrsOpen(true) : Alert.alert(tr("me.crList"), tr("me.noCrs"))
            }
          />
        </View>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <MenuTile
            icon="notes"
            label={tr("me.notes")}
            tone="purple"
            onPress={() => router.push("/notes")}
          />
          <MenuTile
            icon="check"
            label={tr("me.attendance")}
            tone="info"
            onPress={() => router.push("/attendance")}
          />
        </View>
      </View>

      <SettingsGroup title={tr("me.mySchedule").toUpperCase()}>
        {student ? (
          <SettingsRow
            title={tr("me.extra")}
            subtitle={
              extraCount
                ? fill(tr("me.extraCount"), { n: localDigits(extraCount, locale) })
                : tr("me.extraSub")
            }
            onPress={() => router.push("/extra-courses")}
          />
        ) : null}
        {student ? (
          <SettingsRow
            title={tr("me.change")}
            subtitle={classLine ? fill(tr("me.changeSub"), { class: classLine }) : tr("me.noClass")}
            onPress={() => router.push("/choose-class?change=1")}
          />
        ) : (
          <SettingsRow
            title={tr("rt.pickSectionButton")}
            subtitle={tr("rt.pickSection")}
            onPress={() => router.push("/choose-class?view=1")}
          />
        )}
        <SettingsRow
          title={tr("me.calendar")}
          subtitle={tr("ics.export")}
          onPress={() => router.push("/settings")}
          last
        />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow
          title={tr("me.reminders")}
          subtitle={
            reminders.minutes > 0
              ? fill(tr("rem.minutes"), { n: localDigits(reminders.minutes, locale) })
              : tr("rem.off")
          }
          onPress={() => router.push("/settings")}
        />
        <SettingsRow
          title={tr("me.settings")}
          subtitle={tr("me.settingsSub")}
          onPress={() => router.push("/settings")}
          last
        />
      </SettingsGroup>

      <SettingsGroup title={tr("me.more").toUpperCase()}>
        {canApply ? (
          <SettingsRow title={tr("cra.title")} onPress={() => router.push("/apply-cr")} />
        ) : null}
        {myCrSections.length ? (
          <SettingsRow
            title={tr("me.myCr")}
            subtitle={myCrSections.map((c) => n.section(c.section_id)).join(", ")}
            onPress={() =>
              router.navigate({
                pathname: "/routine",
                params: { section: myCrSections[0]!.section_id, lab: "" },
              })
            }
          />
        ) : null}
        <SettingsRow
          title={tr("me.language")}
          subtitle={tr(locale === "bn" ? "st.lang.bn" : "st.lang.en")}
          onPress={() => router.push("/settings")}
        />
        <SettingsRow title={tr("me.theme")} onPress={() => router.push("/settings")} />
        <SettingsRow title={tr("me.about")} onPress={() => router.push("/settings")} last />
      </SettingsGroup>

      <CrContactSheet
        crs={ownCrs}
        visible={crsOpen}
        locale={locale}
        onClose={() => setCrsOpen(false)}
      />
    </ScrollView>
  );
}
