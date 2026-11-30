import { router } from "expo-router";
import { ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  classParts,
  crApplyRules,
  featureOn,
  fill,
  localDigits,
  t,
  type MessageKey,
} from "@nfe/core";
import {
  Button,
  Card,
  ProfileCard,
  Rise,
  SectionHeader,
  SettingsGroup,
  SettingsRow,
  Text,
  useTheme,
} from "@nfe/ui/native";
import { ON_GRADIENT } from "@nfe/ui";
import { DeveloperCard } from "../../src/about/developer-card";
import { useAuth } from "../../src/auth/auth-provider";
import { QuickAccess } from "../../src/home/quick-access";
import { useReminderChoice } from "../../src/reminders/use-reminder-choice";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";

/**
 * Screen 7 — Menu: profile card (photo, department, batch, View profile),
 * Quick access, then every entry grouped — Academic (extra courses N-10,
 * change class, calendar, Apply as CR, My CR sections), Preferences
 * (notifications, reminders, settings N-14, language, theme), More (all CRs,
 * search, about & updates), Sign out (signed in only) — and About us
 * (developer) at the bottom.
 */
export default function MenuTab() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const setting = useSettings();
  const reminders = useReminderChoice();
  const local = useRoutineData();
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
  const parts = classParts(n, own);
  const batchLine = parts
    ? [
        parts.batch
          ? fill(tr("home.batchSection"), { b: parts.batch, s: parts.section })
          : parts.section,
        parts.lab ? fill(tr("home.lab"), { g: parts.lab }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  const myCrSections = profile
    ? local.sectionCrs.filter((c) => c.user_id === auth.session?.user.id)
    : [];
  const extraCount = local.extra.length;
  const name = guest
    ? tr("home.guestName")
    : profile?.full_name || (profile?.email ?? tr("home.guestName"));

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 18,
        padding: 16,
        paddingTop: insets.top + 16,
        paddingBottom: 24,
      }}
    >
      <Rise>
        <ProfileCard
          name={name}
          imageUrl={profile?.avatar_url ?? undefined}
          lines={[locale === "bn" ? home.name_bn : home.name_en, batchLine]}
          actionLabel={profile ? tr("me.viewProfile") : undefined}
          onAction={() => router.push("/profile")}
        >
          {guest ? (
            <View style={{ gap: 12, marginTop: 14 }}>
              <Text variant="small" rawColor={ON_GRADIENT}>
                {tr("home.guest")}
              </Text>
              <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
            </View>
          ) : null}
        </ProfileCard>
      </Rise>

      <Rise delay={60} style={{ gap: 10 }}>
        <SectionHeader title={tr("me.quickAccess")} />
        <Card>
          <QuickAccess locale={locale} teacher={!!local.teaching} />
        </Card>
      </Rise>

      <SettingsGroup title={tr("me.academic").toUpperCase()}>
        {student ? (
          <SettingsRow
            icon="plus"
            tone="purple"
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
            icon="users"
            tone="info"
            title={tr("me.change")}
            subtitle={classLine ? fill(tr("me.changeSub"), { class: classLine }) : tr("me.noClass")}
            onPress={() => router.push("/choose-class?change=1")}
          />
        ) : (
          <SettingsRow
            icon="users"
            tone="info"
            title={tr("rt.pickSectionButton")}
            subtitle={tr("rt.pickSection")}
            onPress={() => router.push("/choose-class?view=1")}
          />
        )}
        <SettingsRow
          icon="calendar"
          tone="accent"
          title={tr("me.calendar")}
          subtitle={tr("ics.export")}
          onPress={() => router.push("/settings?section=calendar")}
          last={!canApply && !myCrSections.length}
        />
        {canApply ? (
          <SettingsRow
            icon="sparkles"
            tone="warning"
            title={tr("cra.title")}
            onPress={() => router.push("/apply-cr")}
            last={!myCrSections.length}
          />
        ) : null}
        {myCrSections.length ? (
          <SettingsRow
            icon="sparkles"
            tone="warning"
            title={tr("me.myCr")}
            subtitle={myCrSections.map((c) => n.section(c.section_id)).join(", ")}
            onPress={() =>
              router.navigate({
                pathname: "/routine",
                params: { section: myCrSections[0]!.section_id, lab: "" },
              })
            }
            last
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title={tr("me.preferences").toUpperCase()}>
        <SettingsRow
          icon="bell"
          tone="danger"
          title={tr("me.notifications")}
          subtitle={tr("me.notificationsSub")}
          onPress={() => router.push("/notifications")}
        />
        <SettingsRow
          icon="clock"
          tone="warning"
          title={tr("me.reminders")}
          subtitle={
            reminders.minutes > 0
              ? fill(tr("rem.minutes"), { n: localDigits(reminders.minutes, locale) })
              : tr("rem.off")
          }
          onPress={() => router.push("/settings?section=reminders")}
        />
        <SettingsRow
          icon="settings"
          tone="neutral"
          title={tr("me.settings")}
          subtitle={tr("me.settingsSub")}
          onPress={() => router.push("/settings")}
        />
        <SettingsRow
          icon="globe"
          tone="info"
          title={tr("me.language")}
          subtitle={tr(locale === "bn" ? "st.lang.bn" : "st.lang.en")}
          onPress={() => router.push("/settings?section=language")}
        />
        <SettingsRow
          icon="sparkles"
          tone="purple"
          title={tr("me.theme")}
          onPress={() => router.push("/settings?section=theme")}
          last
        />
      </SettingsGroup>

      <SettingsGroup title={tr("me.more").toUpperCase()}>
        <SettingsRow
          icon="users"
          tone="accent"
          title={tr("crl.title")}
          subtitle={tr("crl.sub")}
          onPress={() => router.push("/crs")}
        />
        <SettingsRow
          icon="search"
          tone="info"
          title={tr("me.search")}
          subtitle={tr("me.searchSub")}
          onPress={() => router.push("/search")}
        />
        <SettingsRow
          icon="info"
          tone="neutral"
          title={tr("me.about")}
          onPress={() => router.push("/settings?section=about")}
          last
        />
      </SettingsGroup>

      {profile ? (
        <SettingsGroup title={tr("st.account").toUpperCase()}>
          <SettingsRow
            icon="logOut"
            tone="danger"
            title={tr("auth.signOut")}
            subtitle={profile.email}
            onPress={() => void auth.signOut()}
            last
          />
        </SettingsGroup>
      ) : null}

      <DeveloperCard locale={locale} />
    </ScrollView>
  );
}
