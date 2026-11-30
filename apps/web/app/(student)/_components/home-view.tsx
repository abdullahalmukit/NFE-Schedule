"use client";
/**
 * Home on the web (mockup 2, HOME-1): greeting, today, next class, the day's
 * list, exams, deadlines and the version banner — computed from the local data
 * exactly like the phone (`homeView`).
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  classParts,
  colorSequence,
  dateLine,
  dayIndexOfDate,
  fill,
  formatDuration,
  formatTime,
  homeCardOrder,
  homeView,
  liveStates,
  sectionColorMap,
  localDigits,
  localIsoDate,
  localTime,
  str,
  toMinutes,
  versionBanner,
  type AcademicEventRow,
  type MessageKey,
  type RoutineEntry,
} from "@nfe/core";
import {
  Avatar,
  Card,
  ClassRow,
  DateTile,
  gradientBg,
  TEXT_GRADIENT,
  IconButton,
  InfoBanner,
  NextClassCard,
  Pill,
  SectionHeader,
} from "@nfe/ui/web";
import { kvGet, kvSet } from "@/lib/offline/db";
import { useNotifications } from "@/lib/offline/notifications";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings } from "@/lib/offline/use-local";
import { useNow } from "@/lib/offline/use-now";
import { FreshnessLabel } from "./freshness-label";
import { InstallCard } from "./install-card";
import { QuickAccess } from "./quick-access";

/** Closed version banner (RT-8), kept in this browser. */
const BANNER_KV = "home.version_banner_closed";

export function HomeView() {
  const { stage, locale, tr } = useStudent();
  const router = useRouter();
  const setting = useSettings();
  const local = useRoutineData();
  const me = useMe();
  const notifications = useNotifications();
  const now = useNow();
  const names = local.names;

  const [closedBanner, setClosedBanner] = useState<string | null>(null);
  useEffect(() => {
    void kvGet<string>(BANNER_KV).then(setClosedBanner);
  }, []);

  const today = localIsoDate(now);
  const week = setting("week");
  const dayNames = locale === "bn" ? week.day_names_bn : week.day_names_en;
  const department = setting("department");
  const deptName = locale === "bn" ? department.name_bn : department.name_en;
  const own = local.own;
  // FAC-3: a faculty account sees its own teaching classes.
  const viewer = local.viewer;
  const teaching = viewer?.teacher ?? null;
  const parts = classParts(names, own);
  const classLine = parts
    ? [
        parts.batch
          ? fill(tr("home.batchSection"), { b: parts.batch, s: parts.section })
          : parts.section,
        parts.lab ? fill(tr("home.lab"), { g: parts.lab }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : teaching
      ? `${tr("home.teaching")} · ${names.teacherInitial(teaching.facultyId)}`
      : "";
  const myClass = own
    ? [
        names.section(own.sectionId),
        own.labGroupId ? fill(tr("onb.labShort"), { g: names.labGroup(own.labGroupId) }) : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : teaching
      ? `${tr("home.teaching")} · ${names.teacherInitial(teaching.facultyId)}`
      : null;

  const view = useMemo(
    () =>
      local.data && viewer
        ? homeView(local.data, viewer, local.events, today, localTime(now))
        : null,
    [local.data, local.events, viewer, today, now],
  );
  const banner = local.data
    ? versionBanner(
        local.versions,
        local.data.semesterId,
        today,
        now.getTime(),
        setting("changed_badge_days"),
        closedBanner,
      )
    : null;

  const time = (v: string) => formatTime(v, "file", locale);
  const entryMeta = (e: RoutineEntry) =>
    [
      e.status === "cancelled" ? tr("home.cancelled") : null,
      names.courseCode(e.courseId),
      teaching ? names.section(e.sectionId) : names.teacherInitial(e.facultyId),
      names.room(e.roomId),
    ]
      .filter(Boolean)
      .join(" · ");

  function events(kind: "exams" | "deadlines", rows: AcademicEventRow[]) {
    if (!rows.length) return null;
    return (
      <section key={kind} className="flex flex-col gap-3">
        <SectionHeader title={tr(`card.${kind}`)} />
        <Card padding="md">
          {rows.map((e, i) => {
            const [, m, d] = e.date.split("-").map(Number);
            const code = names.courseCode(e.course_id);
            const pills: { label: string; tone?: "warning" | "neutral" }[] = [];
            if (e.in_class_time) pills.push({ label: tr("home.inClassTime"), tone: "warning" });
            else if (e.start_time) pills.push({ label: time(e.start_time) });
            if (e.room_id) pills.push({ label: names.room(e.room_id) });
            return (
              <div
                key={e.id}
                className={`flex gap-4 py-3 ${i > 0 ? "border-t border-border" : ""}`}
              >
                <DateTile
                  month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
                  day={localDigits(String(d).padStart(2, "0"), locale)}
                  gradient={kind === "exams" ? "sunset" : "ocean"}
                />
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <p className="line-clamp-2 font-body text-body font-semibold">{e.title}</p>
                  <p className="truncate font-body text-small text-text-muted">
                    {[code, e.course_id ? names.courseTitle(e.course_id) : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  {pills.length ? (
                    <div className="flex flex-wrap gap-2">
                      {pills.map((p) => (
                        <Pill key={p.label} label={p.label} tone={p.tone} size="sm" />
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            );
          })}
        </Card>
      </section>
    );
  }

  const cards: Record<string, () => ReactNode> = {
    next_class: () => {
      if (!view) return null;
      const n = view.next;
      if (!n) {
        return (
          <Card key="next_class">
            <p className="font-body text-body text-text-muted">{tr("home.noUpcoming")}</p>
          </Card>
        );
      }
      const when =
        n.when === "later"
          ? (dayNames[dayIndexOfDate(n.date)] ?? "")
          : tr(`home.when.${n.when}` as MessageKey);
      const course = names.course(n.entry.courseId);
      const type = str(course?.type);
      // A running class: "Ongoing" with time passed and left (moves on with `now`).
      const start = toMinutes(n.entry.start);
      const end = toMinutes(n.entry.end);
      const at = toMinutes(localTime(now));
      const running = n.when === "now" && start <= at && at < end;
      return (
        <NextClassCard
          key="next_class"
          caption={running ? tr("home.ongoingClass") : `${tr("home.upcomingClass")} · ${when}`}
          progress={
            running
              ? {
                  value: (at - start) / (end - start),
                  passed: fill(tr("rt.passed"), { m: formatDuration(at - start, locale) }),
                  left: fill(tr("rt.left"), { m: formatDuration(end - at, locale) }),
                }
              : undefined
          }
          onClick={() => router.push(`/routine?date=${n.date}`)}
          title={names.courseTitle(n.entry.courseId)}
          subtitle={[
            str(course?.code),
            type ? tr(`course.type.${type}` as MessageKey) : null,
            teaching ? names.section(n.entry.sectionId) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          time={`${time(n.entry.start)} – ${time(n.entry.end)}`}
          initial={names.teacherInitial(n.entry.facultyId)}
          room={names.room(n.entry.roomId)}
        />
      );
    },
    today: () => {
      const list = view?.list;
      if (!list || !list.entries.length) return null;
      // Same colours as the Routine tab; two classes in a row never the same.
      const colors = colorSequence(
        list.entries.map((e) => names.courseCode(e.courseId)),
        local.data ? sectionColorMap(local.data.slots, own, names.courseCode) : undefined,
      );
      // The list is today: running and finished classes are marked, like the Routine tab.
      const live = list.date === today ? liveStates(list.entries, localTime(now)) : new Map();
      return (
        <section key="today" className="flex flex-col gap-3">
          <SectionHeader
            title={dateLine(list.date, locale, dayNames)}
            actionLabel={tr("home.fullWeek")}
            onAction={() => router.push(`/routine?view=weekly&date=${list.date}`)}
          />
          <Card padding="md">
            {list.entries.map((e, i) => (
              <div key={e.key} className={i > 0 ? "border-t border-border" : undefined}>
                <ClassRow
                  time={time(e.start)}
                  title={names.courseTitle(e.courseId)}
                  meta={entryMeta(e)}
                  colorIndex={colors[i] ?? 0}
                  live={
                    live.get(e.key)?.kind === "now"
                      ? "ongoing"
                      : live.get(e.key)?.kind === "ended"
                        ? "ended"
                        : undefined
                  }
                  liveLabel={
                    live.get(e.key)?.kind === "now"
                      ? tr("rt.ongoing")
                      : live.get(e.key)?.kind === "ended"
                        ? tr("rt.ended")
                        : undefined
                  }
                  onClick={() => router.push(`/routine?date=${list.date}`)}
                />
              </div>
            ))}
          </Card>
        </section>
      );
    },
    quick_access: () => (
      <section key="quick_access" className="flex flex-col gap-3">
        <SectionHeader title={tr("card.quick_access")} />
        <Card>
          <QuickAccess teacher={!!teaching} />
        </Card>
      </section>
    ),
    exams: () => events("exams", view?.exams ?? []),
    deadlines: () => events("deadlines", view?.deadlines ?? []),
    version_banner: () => {
      if (!banner || !myClass || teaching) return null;
      return (
        <InfoBanner
          key="version_banner"
          icon="refresh"
          variant="outlined"
          title={fill(tr("home.versionLive"), { v: localDigits(str(banner.label), locale) })}
          body={fill(tr("home.versionBody"), {
            semester: str(local.semester?.name),
            section: myClass.split(" · ")[0]!,
          })}
          onClick={() => {
            // RT-8: opens "What changed" and is not shown again for that version.
            setClosedBanner(banner.id);
            void kvSet(BANNER_KV, banner.id);
            router.push(`/changes?version=${banner.id}`);
          }}
        />
      );
    },
  };

  const off = view?.today.off;
  const headline = view?.hasClassesToday
    ? tr("home.today")
    : (off?.title ?? tr("home.noClassesToday"));
  const name = me?.full_name || (stage === "guest" ? tr("home.guestName") : (me?.email ?? ""));

  return (
    <>
      <div className="flex items-center gap-3">
        <span
          className="inline-flex shrink-0 rounded-full p-[2px]"
          style={{ background: gradientBg("hero") }}
        >
          <span className="flex rounded-full bg-bg p-[2px]">
            <Avatar size={40} imageUrl={me?.avatar_url ?? undefined} label={name} />
          </span>
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-body text-heading leading-tight font-semibold">{name}</h1>
          {deptName ? (
            <p className="truncate font-body text-small text-text-muted">{deptName}</p>
          ) : null}
          {classLine ? (
            <p className="truncate font-body text-small font-semibold text-accent">{classLine}</p>
          ) : null}
        </div>
        {notifications.signedIn ? (
          <IconButton
            icon="bell"
            label={tr("home.notifications")}
            dot={notifications.unread > 0}
            onClick={() => router.push("/notifications")}
          />
        ) : null}
      </div>

      <div className="flex flex-col gap-0.5">
        <p className="font-body text-small text-text-muted">
          {dateLine(today, locale, dayNames)}
          {view ? (
            <>
              {" · "}
              <span
                className="bg-clip-text font-semibold text-transparent"
                style={{ backgroundImage: TEXT_GRADIENT }}
              >
                {headline}
              </span>
            </>
          ) : null}
        </p>
        <FreshnessLabel />
      </div>

      {stage === "pending" ? (
        <Link href="/pending">
          <InfoBanner icon="alert" tone="warning" title={tr("home.pending")} />
        </Link>
      ) : null}

      {stage === "ready" && me?.account_type === "student" && !me.section_id ? (
        <Link href="/choose-class">
          {me.awaiting_routine ? (
            <InfoBanner
              icon="alert"
              tone="warning"
              title={tr("onb.waiting")}
              body={tr("onb.waitingBody")}
            />
          ) : (
            <InfoBanner
              icon="user"
              tone="warning"
              title={tr("onb.title")}
              body={tr("rt.pickSection")}
            />
          )}
        </Link>
      ) : null}

      {local.loaded && !local.data ? (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("rt.noSemester")}</p>
        </Card>
      ) : null}

      {homeCardOrder(setting("home.cards")).map((card) => cards[card]?.())}

      {/* Install / turn on notifications; hidden once both are done. */}
      {stage === "ready" ? <InstallCard /> : null}

      {stage === "guest" ? (
        <div className="flex flex-col gap-3">
          <p className="font-body text-small text-text-muted">{tr("home.guest")}</p>
          <Link
            href="/sign-in"
            className="inline-flex h-14 w-full items-center justify-center rounded-button bg-accent px-5 font-body text-body font-semibold text-on-accent hover:opacity-90"
          >
            {tr("home.signIn")}
          </Link>
        </div>
      ) : null}
    </>
  );
}
