"use client";
/**
 * Screen 5 Academics (AC-1, AC-3, NT-1): exams (quizzes & labs / mid & final),
 * deadlines and notices for the student's section, lab group and extra
 * courses, with counts; the section's CRs with Contact; "+" to post (N-6) for
 * CRs and teachers, Edit / Delete of their own posts, and Apply as CR (N-7).
 */
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  academicLists,
  crApplyRules,
  crsOf,
  featureOn,
  fill,
  formatTime,
  localDigits,
  localIsoDate,
  noticesFor,
  postTargets,
  shortDate,
  str,
  type AcademicEventRow,
  type MessageKey,
  type NoticeRow,
} from "@nfe/core";
import { Card, ChoiceChip, Icon, IconButton, UnderlineTabs } from "@nfe/ui/web";
import { useRouter } from "next/navigation";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings } from "@/lib/offline/use-local";
import { CrContactSheet } from "../_components/cr-contact-sheet";
import { EventRow } from "../_components/event-row";
import { FreshnessLabel } from "../_components/freshness-label";
import { PostActions } from "../_components/post/post-actions";

type Tab = "exams" | "deadlines" | "notices";
type ExamFilter = "quizLab" | "midFinal";

export default function AcademicsPage() {
  const { tr, locale, stage, userId, online } = useStudent();
  const router = useRouter();
  const setting = useSettings();
  const local = useRoutineData();
  const me = useMe();
  const policy = setting("cr.policy");
  const anySemester = !policy.expire_with_semester;
  // Only students apply for CR access; teachers never see the link.
  const canApply =
    stage === "ready" &&
    me?.account_type === "student" &&
    crApplyRules(policy, featureOn(local.flags, "cr_apply")) !== null;
  const [contactOpen, setContactOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("exams");
  const [filter, setFilter] = useState<ExamFilter>("quizLab");
  const [open, setOpen] = useState<string | null>(null);
  const n = local.names;
  const own = local.own;
  const today = localIsoDate(new Date());
  const semesterId = str(local.semester?.id);

  const student = useMemo(
    // FAC-3: a teacher sees exams, deadlines and notices about their own courses.
    () =>
      own ? { ...own, batchId: own.batchId ?? n.batchOfSection(own.sectionId) } : local.teaching,
    [own, n, local.teaching],
  );
  const lists = useMemo(
    () => (student ? academicLists(local.events, student, today) : null),
    [local.events, student, today],
  );
  const notices = useMemo(
    () =>
      student
        ? noticesFor(local.notices as unknown as NoticeRow[], student, new Date().toISOString())
        : [],
    [local.notices, student],
  );
  const crs =
    own && semesterId ? crsOf(local.sectionCrs, own.sectionId, semesterId, anySemester) : [];
  const targets = useMemo(
    () =>
      stage === "ready" && local.data
        ? postTargets({
            userId,
            facultyId: me?.faculty_id ?? null,
            semesterId: local.data.semesterId,
            anySemester,
            sectionCrs: local.sectionCrs,
            versions: local.data.versions,
            slots: local.data.slots,
          })
        : [],
    [stage, userId, me, local.data, local.sectionCrs, anySemester],
  );
  // Edit / delete: the author's own notices; exams of sections the user posts to (RLS decides again).
  const postsTo = new Set(targets.map((x) => x.sectionId));
  const ownNotice = (x: NoticeRow) =>
    userId !== null && (x as unknown as { author_id?: string }).author_id === userId;

  const time = (v: string) => formatTime(v, "file", locale);
  const eventCard = (e: AcademicEventRow) => {
    const [, m, d] = e.date.split("-").map(Number);
    const pills: { label: string; tone?: "warning" | "neutral" }[] = [];
    if (e.in_class_time) pills.push({ label: tr("home.inClassTime"), tone: "warning" });
    else if (e.start_time)
      pills.push({
        label: e.end_time ? `${time(e.start_time)} – ${time(e.end_time)}` : time(e.start_time),
      });
    const syllabus = str((e as unknown as Record<string, unknown>).syllabus);
    if (syllabus) pills.push({ label: fill(tr("ac.syllabus"), { s: syllabus }) });
    if (e.room_id) pills.push({ label: n.room(e.room_id) });
    const manage = postsTo.has(e.section_id);
    const row = (
      <EventRow
        month={tr(`monthShort.${m}` as MessageKey).toUpperCase()}
        day={localDigits(String(d).padStart(2, "0"), locale)}
        title={`${tr(`ev.kind.${e.kind}` as MessageKey)} · ${e.title}`}
        meta={[
          n.courseCode(e.course_id),
          e.lab_group_id
            ? fill(tr("teacher.labGroup"), { g: n.labGroup(e.lab_group_id) })
            : e.course_id
              ? n.courseTitle(e.course_id)
              : "",
        ]
          .filter(Boolean)
          .join(" · ")}
        pills={pills}
      />
    );
    return (
      <Card key={e.id} padding="md">
        {manage ? (
          <button
            type="button"
            className="w-full text-left"
            aria-expanded={open === e.id}
            onClick={() => setOpen(open === e.id ? null : e.id)}
          >
            {row}
          </button>
        ) : (
          row
        )}
        {manage && open === e.id ? (
          <PostActions table="academic_events" id={e.id} canEdit online={online} locale={locale} />
        ) : null}
      </Card>
    );
  };

  const scopeLabel = (x: NoticeRow) => {
    switch (x.scope) {
      case "department":
        return tr("ac.scope.department");
      case "batch":
        return fill(tr("ac.scope.batch"), { batch: n.batch(x.batch_id) });
      case "section":
        return n.section(x.section_id);
      case "lab_group":
        return x.section_id
          ? n.slotGroup({ section_id: x.section_id, lab_group_id: x.lab_group_id })
          : "";
      case "course":
        return [n.courseCode(x.course_id), n.section(x.section_id)].filter(Boolean).join(" · ");
    }
  };

  const empty = (key: MessageKey) => (
    <p className="mt-2 text-center font-body text-body text-text-muted">{tr(key)}</p>
  );
  const body = () => {
    if (!local.loaded) return null;
    if (stage !== "ready") {
      return (
        <Card>
          <div className="flex flex-col gap-3">
            <p className="font-body text-body text-text-muted">{tr("ac.signIn")}</p>
            {stage === "guest" ? (
              <Link
                href="/sign-in"
                className="inline-flex h-14 w-full items-center justify-center rounded-button bg-accent px-5 font-body text-body font-semibold text-on-accent"
              >
                {tr("home.signIn")}
              </Link>
            ) : null}
          </div>
        </Card>
      );
    }
    if (!student || !lists) {
      return (
        <Card>
          <p className="font-body text-body text-text-muted">{tr("ac.pickSection")}</p>
        </Card>
      );
    }
    if (tab === "exams") {
      const rows = filter === "quizLab" ? lists.quizzesLabs : lists.midFinal;
      return (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <ChoiceChip
              shape="pill"
              label={tr("ac.quizLab")}
              selected={filter === "quizLab"}
              onClick={() => setFilter("quizLab")}
            />
            <ChoiceChip
              shape="pill"
              label={tr("ac.midFinal")}
              selected={filter === "midFinal"}
              onClick={() => setFilter("midFinal")}
            />
          </div>
          {rows.length ? rows.map(eventCard) : empty("ac.empty.exams")}
        </div>
      );
    }
    if (tab === "deadlines") {
      return (
        <div className="flex flex-col gap-3">
          {lists.deadlines.length ? lists.deadlines.map(eventCard) : empty("ac.empty.deadlines")}
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        {notices.length
          ? notices.map((x) => (
              <Card key={x.id} padding="md">
                <button
                  type="button"
                  className="w-full text-left"
                  aria-expanded={open === x.id}
                  onClick={() => setOpen(open === x.id ? null : x.id)}
                >
                  <div className="flex flex-col gap-1">
                    <p className="font-body text-body font-semibold">{x.title}</p>
                    <p className="font-body text-small text-text-muted">
                      {[
                        x.pinned ? tr("ac.pinned") : null,
                        tr(`ac.by.${x.author_role}` as MessageKey),
                        scopeLabel(x),
                        shortDate(localIsoDate(new Date(x.published_at)), locale),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p
                      className={`whitespace-pre-line font-body text-body ${open === x.id ? "" : "line-clamp-3"}`}
                    >
                      {x.body}
                    </p>
                  </div>
                </button>
                {open === x.id && ownNotice(x) ? (
                  <PostActions
                    table="notices"
                    id={x.id}
                    canEdit={x.section_id !== null && postsTo.has(x.section_id)}
                    online={online}
                    locale={locale}
                  />
                ) : null}
              </Card>
            ))
          : empty("ac.empty.notices")}
      </div>
    );
  };

  const exams = lists ? lists.quizzesLabs.length + lists.midFinal.length : undefined;

  return (
    <>
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="font-display text-display font-bold">{tr("tab.academics")}</h1>
          <p className="font-body text-body text-text-muted">{tr("ac.subtitle")}</p>
          <FreshnessLabel />
        </div>
        {targets.length ? (
          <IconButton icon="plus" label={tr("ac.post")} onClick={() => router.push("/post")} />
        ) : null}
      </div>

      <UnderlineTabs<Tab>
        tabs={[
          { value: "exams", label: tr("ac.tab.exams"), count: exams },
          { value: "deadlines", label: tr("ac.tab.deadlines"), count: lists?.deadlines.length },
          {
            value: "notices",
            label: tr("ac.tab.notices"),
            count: lists ? notices.length : undefined,
          },
        ]}
        value={tab}
        onChange={setTab}
      />

      {body()}

      {own && stage === "ready" ? (
        <Card padding="md">
          <div className="flex items-center gap-3 py-1">
            <span className="text-accent">
              <Icon name="users" size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-body text-body font-semibold">
                {fill(tr("ac.yourCrs"), { section: n.section(own.sectionId) })}
              </p>
              <p className="font-body text-small text-text-muted">
                {crs.length ? crs.map((c) => c.full_name || "—").join(" · ") : tr("ac.noCr")}
              </p>
            </div>
            {crs.some((c) => c.phone) ? (
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="font-body text-body font-semibold text-accent"
              >
                {tr("ac.contact")}
              </button>
            ) : null}
          </div>
        </Card>
      ) : null}

      {canApply && stage === "ready" ? (
        <Link
          href="/apply-cr"
          className="self-center text-center font-body text-body text-text-muted"
        >
          {tr("ac.applyPrompt")}{" "}
          <span className="font-semibold text-accent">{tr("ac.applyLink")}</span>
        </Link>
      ) : null}

      <CrContactSheet crs={crs} open={contactOpen} onClose={() => setContactOpen(false)} />
    </>
  );
}
