"use client";
/**
 * Screen 7 Menu on the web: profile card (Edit → name), tiles (faculty
 * directory, CR list, notes, attendance), "My schedule" (extra courses,
 * change class), Settings (N-14), then My CR sections, language, theme,
 * about. Calendar export opens Settings; reminders and applying as CR are
 * on the phone app.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill, localDigits } from "@nfe/core";
import { Avatar, Card, MenuTile, SettingsGroup, SettingsRow } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings } from "@/lib/offline/use-local";
import { CrContactSheet } from "../_components/cr-contact-sheet";

export default function MenuPage() {
  const { tr, locale, stage, userId } = useStudent();
  const router = useRouter();
  const setting = useSettings();
  const local = useRoutineData();
  const me = useMe();
  const [crsOpen, setCrsOpen] = useState(false);
  const [noCr, setNoCr] = useState(false);
  const n = local.names;
  const profile = stage === "ready" ? me : null;
  const guest = stage === "guest";
  const student = profile?.account_type === "student";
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
  const myCrSections = profile ? local.sectionCrs.filter((c) => c.user_id === userId) : [];
  const extraCount = local.extra.length;

  return (
    <>
      <Card>
        <div className="flex items-center gap-4">
          <Avatar size={64} label={profile?.full_name ?? undefined} />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h1 className="truncate font-body text-heading font-semibold">
              {guest
                ? tr("home.guestName")
                : profile?.full_name || (profile?.email ?? tr("home.guestName"))}
            </h1>
            <p className="truncate font-body text-body text-text-muted">
              {locale === "bn" ? home.name_bn : home.name_en}
            </p>
            {classLine ? (
              <p className="truncate font-body text-body font-semibold text-accent">{classLine}</p>
            ) : null}
          </div>
          {profile ? (
            <Link href="/profile" className="font-body text-body font-semibold text-accent">
              {tr("me.edit")}
            </Link>
          ) : null}
        </div>
        {guest ? (
          <div className="mt-4 flex flex-col gap-3">
            <p className="font-body text-small text-text-muted">{tr("home.guest")}</p>
            <Link
              href="/sign-in"
              className="inline-flex h-14 w-full items-center justify-center rounded-button bg-accent px-5 font-body text-body font-semibold text-on-accent"
            >
              {tr("home.signIn")}
            </Link>
          </div>
        ) : null}
      </Card>

      <div className="grid grid-cols-2 gap-3">
        <MenuTile
          icon="contact"
          label={tr("dir.title")}
          tone="warning"
          onClick={() => router.push("/faculty")}
        />
        <MenuTile
          icon="users"
          label={tr("me.crList")}
          tone="accent"
          onClick={() => (own && ownCrs.length ? setCrsOpen(true) : setNoCr(true))}
        />
        <MenuTile
          icon="notes"
          label={tr("me.notes")}
          tone="purple"
          onClick={() => router.push("/notes")}
        />
        <MenuTile
          icon="check"
          label={tr("me.attendance")}
          tone="info"
          onClick={() => router.push("/attendance")}
        />
      </div>
      {noCr ? <p className="font-body text-small text-text-muted">{tr("me.noCrs")}</p> : null}

      <SettingsGroup title={tr("me.mySchedule").toUpperCase()}>
        {student ? (
          <SettingsRow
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
            title={tr("me.change")}
            subtitle={classLine ? fill(tr("me.changeSub"), { class: classLine }) : tr("me.noClass")}
            onClick={() => router.push("/choose-class?change=1")}
          />
        ) : (
          <SettingsRow
            title={tr("rt.pickSectionButton")}
            subtitle={tr("rt.pickSection")}
            onClick={() => router.push("/choose-class?view=1")}
          />
        )}
        <SettingsRow
          title={tr("me.calendar")}
          subtitle={tr("ics.export")}
          onClick={() => router.push("/settings")}
        />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow title={tr("me.reminders")} subtitle={tr("rem.phoneOnly")} />
        <SettingsRow
          title={tr("me.settings")}
          subtitle={tr("me.settingsSub")}
          onClick={() => router.push("/settings")}
        />
      </SettingsGroup>

      <SettingsGroup title={tr("me.more").toUpperCase()}>
        {myCrSections.length ? (
          <SettingsRow
            title={tr("me.myCr")}
            subtitle={myCrSections.map((c) => n.section(c.section_id)).join(", ")}
            onClick={() => router.push(`/routine?section=${myCrSections[0]!.section_id}&lab=`)}
          />
        ) : null}
        <SettingsRow
          title={tr("me.language")}
          subtitle={tr(locale === "bn" ? "st.lang.bn" : "st.lang.en")}
          onClick={() => router.push("/settings")}
        />
        <SettingsRow title={tr("me.theme")} onClick={() => router.push("/settings")} />
        <SettingsRow title={tr("me.about")} onClick={() => router.push("/settings")} />
      </SettingsGroup>

      <CrContactSheet crs={ownCrs} open={crsOpen} onClose={() => setCrsOpen(false)} />
    </>
  );
}
