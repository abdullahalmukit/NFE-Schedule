"use client";
/**
 * Screen 7 Menu on the web: profile card (photo, department, batch, View
 * profile), Quick access, then every menu entry grouped — Academic (extra
 * courses, change class, calendar, My CR sections), Preferences
 * (notifications, reminders, settings, language, theme), More (all CRs,
 * about & updates), Sign out (signed in only) — and About us (developer) at
 * the bottom; Apply as CR when applications are open. Reminders are on the
 * phone app.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition } from "react";
import { classParts, crApplyRules, featureOn, fill, localDigits } from "@nfe/core";
import {
  Card,
  ON_GRADIENT_BUTTON,
  ProfileCard,
  SectionHeader,
  SettingsGroup,
  SettingsRow,
} from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings } from "@/lib/offline/use-local";
import { signOut } from "../../actions";
import { DeveloperCard } from "../_components/developer-card";
import { QuickAccess } from "../_components/quick-access";

export default function MenuPage() {
  const { tr, locale, stage, userId } = useStudent();
  const router = useRouter();
  const setting = useSettings();
  const local = useRoutineData();
  const me = useMe();
  const n = local.names;
  const profile = stage === "ready" ? me : null;
  const guest = stage === "guest";
  const student = profile?.account_type === "student";
  const home = setting("department");
  const own = local.own;
  const parts = classParts(n, own);
  const classLine = own
    ? [
        n.section(own.sectionId),
        own.labGroupId ? fill(tr("onb.labShort"), { g: n.labGroup(own.labGroupId) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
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
  const myCrSections = profile ? local.sectionCrs.filter((c) => c.user_id === userId) : [];
  const canApply =
    student && crApplyRules(setting("cr.policy"), featureOn(local.flags, "cr_apply")) !== null;
  const extraCount = local.extra.length;
  const name = guest
    ? tr("home.guestName")
    : profile?.full_name || (profile?.email ?? tr("home.guestName"));

  return (
    <>
      <ProfileCard
        name={name}
        imageUrl={profile?.avatar_url ?? undefined}
        lines={[locale === "bn" ? home.name_bn : home.name_en, batchLine]}
        action={
          profile ? (
            <Link href="/profile" className={ON_GRADIENT_BUTTON}>
              {tr("me.viewProfile")}
            </Link>
          ) : null
        }
      >
        {guest ? (
          <div className="relative mt-4 flex flex-col gap-3">
            <p className="font-body text-small opacity-90">{tr("home.guest")}</p>
            <Link href="/sign-in" className={ON_GRADIENT_BUTTON}>
              {tr("home.signIn")}
            </Link>
          </div>
        ) : null}
      </ProfileCard>

      <section className="flex flex-col gap-3">
        <SectionHeader title={tr("me.quickAccess")} />
        <Card>
          <QuickAccess teacher={!!local.teaching} />
        </Card>
      </section>

      <SettingsGroup title={tr("me.academic")}>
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
            onClick={() => router.push("/extra-courses")}
          />
        ) : null}
        {student ? (
          <SettingsRow
            icon="users"
            tone="info"
            title={tr("me.change")}
            subtitle={classLine ? fill(tr("me.changeSub"), { class: classLine }) : tr("me.noClass")}
            onClick={() => router.push("/choose-class?change=1")}
          />
        ) : (
          <SettingsRow
            icon="users"
            tone="info"
            title={tr("rt.pickSectionButton")}
            subtitle={tr("rt.pickSection")}
            onClick={() => router.push("/choose-class?view=1")}
          />
        )}
        <SettingsRow
          icon="calendar"
          tone="accent"
          title={tr("me.calendar")}
          subtitle={tr("ics.export")}
          onClick={() => router.push("/settings?section=calendar")}
        />
        {canApply ? (
          <SettingsRow
            icon="sparkles"
            tone="warning"
            title={tr("cra.title")}
            onClick={() => router.push("/apply-cr")}
          />
        ) : null}
        {myCrSections.length ? (
          <SettingsRow
            icon="sparkles"
            tone="warning"
            title={tr("me.myCr")}
            subtitle={myCrSections.map((c) => n.section(c.section_id)).join(", ")}
            onClick={() => router.push(`/routine?section=${myCrSections[0]!.section_id}&lab=`)}
          />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title={tr("me.preferences")}>
        <SettingsRow
          icon="bell"
          tone="danger"
          title={tr("me.notifications")}
          subtitle={tr("me.notificationsSub")}
          onClick={() => router.push("/notifications")}
        />
        <SettingsRow
          icon="clock"
          tone="warning"
          title={tr("me.reminders")}
          subtitle={tr("rem.phoneOnly")}
        />
        <SettingsRow
          icon="settings"
          tone="neutral"
          title={tr("me.settings")}
          subtitle={tr("me.settingsSub")}
          onClick={() => router.push("/settings")}
        />
        <SettingsRow
          icon="globe"
          tone="info"
          title={tr("me.language")}
          subtitle={tr(locale === "bn" ? "st.lang.bn" : "st.lang.en")}
          onClick={() => router.push("/settings?section=language")}
        />
        <SettingsRow
          icon="sparkles"
          tone="purple"
          title={tr("me.theme")}
          onClick={() => router.push("/settings?section=theme")}
        />
      </SettingsGroup>

      <SettingsGroup title={tr("me.more")}>
        <SettingsRow
          icon="users"
          tone="accent"
          title={tr("crl.title")}
          subtitle={tr("crl.sub")}
          onClick={() => router.push("/crs")}
        />
        <SettingsRow
          icon="search"
          tone="info"
          title={tr("me.search")}
          subtitle={tr("me.searchSub")}
          onClick={() => router.push("/search")}
        />
        <SettingsRow
          icon="info"
          tone="neutral"
          title={tr("me.about")}
          onClick={() => router.push("/settings?section=about")}
        />
      </SettingsGroup>

      {profile ? (
        <SettingsGroup title={tr("st.account")}>
          <SettingsRow
            icon="logOut"
            tone="danger"
            title={tr("auth.signOut")}
            subtitle={profile.email}
            onClick={() => startTransition(() => signOut())}
          />
        </SettingsGroup>
      ) : null}

      <DeveloperCard />
    </>
  );
}
