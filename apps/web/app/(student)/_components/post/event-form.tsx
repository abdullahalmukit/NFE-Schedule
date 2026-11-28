"use client";
import { useState } from "react";
import {
  academicEventForm,
  coursesOfSection,
  EVENT_KINDS,
  formatTime,
  oneRow,
  t,
  type AcademicEventRow,
  type MessageKey,
} from "@nfe/core";
import { TextField } from "@nfe/ui/web";
import { createClient } from "@/lib/supabase/client";
import type { PostContext } from "./context";
import { Chips } from "./chips";
import { DatePicker } from "./date-picker";
import { Field } from "./field";
import { RoomPicker } from "./room-picker";
import { SubmitButton } from "./submit-button";
import { TimeFields } from "./time-fields";

type Kind = (typeof EVENT_KINDS)[number];

/** An exam / deadline as stored, with the optional texts the form edits. */
export type EditableEvent = AcademicEventRow & { syllabus?: string | null; note?: string | null };

/**
 * N-6 Exam / deadline (AC-2): type, title, course, lab group, date, time or
 * "in class time", room, syllabus. With `initial`, edits that post.
 */
export function EventForm({ ctx, initial }: { ctx: PostContext; initial?: EditableEvent }) {
  const tr = (key: MessageKey) => t(ctx.locale, key);
  const [kind, setKind] = useState<Kind>(initial?.kind ?? "quiz");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [courseId, setCourseId] = useState(initial?.course_id ?? "");
  const [labGroupId, setLabGroupId] = useState(initial?.lab_group_id ?? "");
  const [date, setDate] = useState(initial?.date ?? ctx.today);
  const [inClass, setInClass] = useState(initial?.in_class_time ?? true);
  const [start, setStart] = useState(initial?.start_time?.slice(0, 5) ?? "");
  const [end, setEnd] = useState(initial?.end_time?.slice(0, 5) ?? "");
  const [roomId, setRoomId] = useState(initial?.room_id ?? "");
  const [syllabus, setSyllabus] = useState(initial?.syllabus ?? "");
  const [note, setNote] = useState(initial?.note ?? "");

  const groups = ctx.local.labGroupsOf(ctx.sectionId);
  const courses = coursesOfSection(ctx.local, ctx.sectionId, ctx.today);
  const slots = [...(ctx.local.data?.timeSlots ?? [])].sort((a, b) => a.position - b.position);

  async function submit() {
    // An edit may keep its date even when that day has passed.
    if (date < ctx.today && date !== initial?.date) return ctx.fail("date");
    const parsed = academicEventForm.safeParse({
      section_id: ctx.sectionId,
      kind,
      title,
      course_id: courseId,
      lab_group_id: labGroupId,
      date,
      in_class_time: inClass,
      start_time: start,
      end_time: end,
      room_id: roomId,
      syllabus,
      note,
    });
    if (!parsed.success) return ctx.fail(parsed.error.issues[0]?.message ?? "generic");
    const supabase = createClient();
    const ok = await ctx.send(() =>
      initial
        ? oneRow(
            supabase.from("academic_events").update(parsed.data).eq("id", initial.id).select("id"),
          )
        : supabase.from("academic_events").insert({ ...parsed.data, created_by: ctx.userId }),
    );
    if (ok && !initial) {
      setTitle("");
      setSyllabus("");
      setNote("");
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <Field label={tr("post.kind")}>
        <Chips
          options={EVENT_KINDS.map((k) => ({ value: k, label: tr(`ev.kind.${k}` as MessageKey) }))}
          value={kind}
          onChange={setKind}
        />
      </Field>
      <Field label={tr("post.titleField")}>
        <TextField value={title} onChange={setTitle} label={tr("post.titleField")} />
      </Field>
      {courses.length ? (
        <Field label={tr("post.course")}>
          <Chips options={courses} value={courseId} onChange={setCourseId} />
        </Field>
      ) : null}
      {groups.length ? (
        <Field label={tr("post.labGroup")}>
          <Chips
            options={[
              { value: "", label: tr("post.allGroups") },
              ...groups.map((g) => ({ value: g.id, label: g.name })),
            ]}
            value={labGroupId}
            onChange={setLabGroupId}
          />
        </Field>
      ) : null}
      <Field label={tr("post.date")}>
        <DatePicker
          value={date}
          onChange={setDate}
          locale={ctx.locale}
          startDay={ctx.startDay}
          dayNames={ctx.dayNames}
        />
      </Field>
      <Field label={tr("cs.time")}>
        <Chips
          options={[
            { value: "in", label: tr("post.inClass") },
            { value: "at", label: tr("post.atTime") },
          ]}
          value={inClass ? "in" : "at"}
          onChange={(v) => setInClass(v === "in")}
        />
        {inClass ? null : (
          <>
            <Chips
              options={slots.map((s) => ({
                value: s.id,
                label: formatTime(s.start_time, "file", ctx.locale),
              }))}
              value={slots.find((s) => s.start_time.slice(0, 5) === start)?.id ?? null}
              onChange={(id) => {
                const s = slots.find((x) => x.id === id);
                if (!s) return;
                setStart(s.start_time.slice(0, 5));
                setEnd(s.end_time.slice(0, 5));
              }}
            />
            <TimeFields
              start={start}
              end={end}
              onStart={setStart}
              onEnd={setEnd}
              locale={ctx.locale}
            />
          </>
        )}
      </Field>
      <Field label={tr("post.room")}>
        <RoomPicker
          rooms={ctx.local.roomList}
          free={null}
          value={roomId}
          onChange={setRoomId}
          optional
          locale={ctx.locale}
        />
      </Field>
      <Field label={tr("post.syllabus")}>
        <TextField value={syllabus} onChange={setSyllabus} label={tr("post.syllabus")} />
      </Field>
      <Field label={tr("post.note")}>
        <TextField value={note} onChange={setNote} label={tr("post.note")} />
      </Field>
      <SubmitButton ctx={ctx} editing={Boolean(initial)} onClick={() => void submit()} />
    </div>
  );
}
