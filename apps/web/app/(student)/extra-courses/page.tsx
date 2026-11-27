"use client";
/**
 * N-10 Extra courses (ME-1): the student's added courses (remove), and Add →
 * course search → sections offering it with their times → lab group. Saved
 * offline through the outbox; the classes join the routine at once.
 */
import { useMemo, useState } from "react";
import {
  courseOfferings,
  extraEnrolmentRow,
  fill,
  formatTime,
  localIsoDate,
  offeredCourseIds,
  roomMatches,
  str,
  type MessageKey,
  type Offering,
  type OfferingSession,
} from "@nfe/core";
import { Button, Card, ChoiceChip, Pill, TextField } from "@nfe/ui/web";
import { queueWrite } from "@/lib/offline/outbox";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { useRoutineData, useTables } from "@/lib/offline/use-local";
import { PageHeader } from "../_components/page-header";

type Step = "list" | "course" | "section" | "lab";

export default function ExtraCoursesPage() {
  const { tr, locale, stage, userId: uid } = useStudent();
  const local = useRoutineData();
  const rows = useTables(["extra_enrolments"]);
  const n = local.names;
  const today = localIsoDate(new Date());
  const semesterId = local.data?.semesterId ?? "";
  const userId = stage === "ready" ? uid : null;

  const [step, setStep] = useState<Step>("list");
  const [query, setQuery] = useState("");
  const [courseId, setCourseId] = useState<string | null>(null);
  const [offering, setOffering] = useState<Offering | null>(null);
  const [labId, setLabId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const mine = useMemo(
    () =>
      (rows?.extra_enrolments ?? []).filter(
        (r) => !r.deleted_at && r.semester_id === semesterId && r.user_id === userId,
      ),
    [rows, semesterId, userId],
  );
  const courses = useMemo(() => {
    if (!local.data) return [];
    return [...offeredCourseIds(local.data, today)]
      .map((id) => ({ id, code: n.courseCode(id), title: n.courseTitle(id) }))
      .filter((c) => !query.trim() || roomMatches(`${c.code} ${c.title}`, query))
      .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }, [local.data, n, today, query]);
  const offerings = useMemo(
    () =>
      local.data && courseId
        ? courseOfferings(local.data, courseId, today, local.own?.sectionId).sort((a, b) =>
            n.section(a.sectionId).localeCompare(n.section(b.sectionId), undefined, {
              numeric: true,
            }),
          )
        : [],
    [local.data, courseId, today, local.own?.sectionId, n],
  );

  const sessionLine = (s: OfferingSession) =>
    [
      tr(`dayShort.${s.day}` as MessageKey),
      `${formatTime(s.start, "file", locale)}–${formatTime(s.end, "file", locale)}`,
      s.labGroupId ? n.labGroup(s.labGroupId) : "",
    ]
      .filter(Boolean)
      .join(" · ");
  const added = (sectionId: string) =>
    mine.some((r) => r.course_id === courseId && r.section_id === sectionId);

  const reset = () => {
    setStep("list");
    setQuery("");
    setCourseId(null);
    setOffering(null);
    setLabId(null);
    setError("");
  };

  async function save(o: Offering, lab: string | null) {
    if (!userId || !courseId) return;
    const parsed = extraEnrolmentRow(o).safeParse({
      id: crypto.randomUUID(),
      user_id: userId,
      semester_id: semesterId,
      course_id: courseId,
      section_id: o.sectionId,
      lab_group_id: lab,
    });
    if (!parsed.success) {
      setError(tr((parsed.error.issues[0]?.message ?? "extra.err.section") as MessageKey));
      return;
    }
    await queueWrite("extra_enrolments", "upsert", parsed.data);
    void runSync("refresh");
    reset();
  }

  const pickSection = (o: Offering) => {
    setOffering(o);
    setError("");
    if (o.labGroupIds.length) {
      setLabId(o.labGroupIds.length === 1 ? o.labGroupIds[0]! : null);
      setStep("lab");
    } else void save(o, null);
  };

  const remove = (r: Record<string, unknown>) => {
    const ask = fill(tr("ex.removeAsk"), {
      course: n.courseCode(str(r.course_id)),
      section: n.section(str(r.section_id)),
    });
    if (!window.confirm(ask)) return;
    void queueWrite("extra_enrolments", "delete", { id: str(r.id) }).then(
      () => void runSync("refresh"),
    );
  };

  const errorLine = error ? <p className="font-body text-small text-danger">{error}</p> : null;
  const note = (key: MessageKey) => (
    <Card>
      <p className="font-body text-body text-text-muted">{tr(key)}</p>
    </Card>
  );

  const body = () => {
    if (!userId || local.own === null) return note("ex.guest");
    if (!local.data) return note("ex.noSemester");

    if (step === "course") {
      return (
        <div className="flex flex-col gap-3">
          <h2 className="font-body text-heading font-semibold">{tr("ex.pickCourse")}</h2>
          <TextField
            value={query}
            onChange={setQuery}
            label={tr("ex.search")}
            placeholder={tr("ex.search")}
            icon="search"
            shape="pill"
            type="search"
          />
          {courses.length ? (
            <Card padding="none">
              {courses.slice(0, 40).map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCourseId(c.id);
                    setStep("section");
                  }}
                  className={`flex w-full flex-col px-4 py-3 text-left hover:bg-surface-raised ${i ? "border-t border-border" : ""}`}
                >
                  <span className="font-body text-body font-semibold">{c.code}</span>
                  {c.title !== c.code ? (
                    <span className="truncate font-body text-small text-text-muted">{c.title}</span>
                  ) : null}
                </button>
              ))}
            </Card>
          ) : (
            note("ex.noCourses")
          )}
        </div>
      );
    }

    if (step === "section" && courseId) {
      return (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-body text-heading font-semibold">{tr("ex.pickSection")}</h2>
            <p className="font-body text-body text-text-muted">
              {n.courseCode(courseId)} · {n.courseTitle(courseId)}
            </p>
          </div>
          {offerings.length
            ? offerings.map((o) => {
                const done = added(o.sectionId);
                return (
                  <button
                    key={o.sectionId}
                    type="button"
                    disabled={done}
                    onClick={() => pickSection(o)}
                    className={`flex flex-col gap-1 rounded-card bg-surface p-4 text-left hover:bg-surface-raised ${done ? "opacity-60" : ""}`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="flex-1 font-body text-body font-semibold">
                        {n.section(o.sectionId)}
                      </span>
                      {done ? <Pill label={tr("ex.added")} tone="accent" size="sm" /> : null}
                    </span>
                    {o.sessions.map((s) => (
                      <span key={s.slotId} className="font-body text-small text-text-muted">
                        {sessionLine(s)}
                      </span>
                    ))}
                  </button>
                );
              })
            : note("ex.noSections")}
          {errorLine}
        </div>
      );
    }

    if (step === "lab" && offering && courseId) {
      const sessionsOf = (g: string) =>
        offering.sessions.filter((s) => !s.labGroupId || s.labGroupId === g);
      return (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-body text-heading font-semibold">{tr("ex.pickLab")}</h2>
            <p className="font-body text-body text-text-muted">
              {n.courseCode(courseId)} · {n.section(offering.sectionId)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[...offering.labGroupIds]
              .sort((a, b) => n.labGroup(a).localeCompare(n.labGroup(b)))
              .map((g) => (
                <ChoiceChip
                  key={g}
                  label={n.labGroup(g)}
                  selected={labId === g}
                  onClick={() => setLabId(g)}
                />
              ))}
          </div>
          {labId ? (
            <Card>
              <div className="flex flex-col gap-1">
                {sessionsOf(labId).map((s) => (
                  <span key={s.slotId} className="font-body text-small text-text-muted">
                    {sessionLine(s)}
                  </span>
                ))}
              </div>
            </Card>
          ) : null}
          {errorLine}
          <Button
            label={tr("ex.save")}
            disabled={!labId}
            onClick={() => void save(offering, labId)}
          />
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-3">
        <p className="font-body text-body text-text-muted">{tr("ex.subtitle")}</p>
        {mine.length
          ? mine.map((r) => (
              <Card key={str(r.id)}>
                <div className="flex items-center gap-3">
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-body text-body font-semibold">
                      {n.courseCode(str(r.course_id))}
                    </span>
                    <span className="truncate font-body text-small text-text-muted">
                      {[
                        n.courseTitle(str(r.course_id)),
                        n.section(str(r.section_id)),
                        r.lab_group_id
                          ? fill(tr("onb.labShort"), { g: n.labGroup(str(r.lab_group_id)) })
                          : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(r)}
                    className="font-body text-small font-semibold text-danger"
                  >
                    {tr("ex.remove")}
                  </button>
                </div>
              </Card>
            ))
          : note("ex.none")}
        <Button label={tr("ex.add")} onClick={() => setStep("course")} />
      </div>
    );
  };

  return (
    <>
      <PageHeader title={tr("ex.title")} />
      {step !== "list" ? (
        <button
          type="button"
          onClick={() =>
            step === "lab" ? setStep("section") : step === "section" ? setStep("course") : reset()
          }
          className="self-start font-body text-small font-semibold text-accent"
        >
          ← {tr("ex.cancel")}
        </button>
      ) : null}
      {body()}
    </>
  );
}
