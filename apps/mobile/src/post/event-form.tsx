import { useState } from "react";
import { View } from "react-native";
import { academicEventForm, EVENT_KINDS, formatTime, t, type MessageKey } from "@nfe/core";
import { Button, TextField } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import { coursesOfSection, type PostContext } from "./context";
import { Chips, DatePicker, Field, RoomPicker } from "./pickers";

type Kind = (typeof EVENT_KINDS)[number];

/** N-6 Exam / deadline (AC-2): type, title, course, lab group, date, time or "in class time", room, syllabus. */
export function EventForm({ ctx }: { ctx: PostContext }) {
  const tr = (key: MessageKey) => t(ctx.locale, key);
  const [kind, setKind] = useState<Kind>("quiz");
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState("");
  const [labGroupId, setLabGroupId] = useState("");
  const [date, setDate] = useState(ctx.today);
  const [inClass, setInClass] = useState(true);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [roomId, setRoomId] = useState("");
  const [syllabus, setSyllabus] = useState("");
  const [note, setNote] = useState("");

  const groups = ctx.local.labGroupsOf(ctx.sectionId);
  const courses = coursesOfSection(ctx.local, ctx.sectionId, ctx.today);
  const slots = [...(ctx.local.data?.timeSlots ?? [])].sort((a, b) => a.position - b.position);

  async function submit() {
    if (date < ctx.today) return ctx.fail("date");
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
    const ok = await ctx.send(() =>
      supabase.from("academic_events").insert({ ...parsed.data, created_by: ctx.userId }),
    );
    if (ok) {
      setTitle("");
      setSyllabus("");
      setNote("");
    }
  }

  return (
    <View style={{ gap: 20 }}>
      <Field label={tr("post.kind")}>
        <Chips
          options={EVENT_KINDS.map((k) => ({ value: k, label: tr(`ev.kind.${k}` as MessageKey) }))}
          value={kind}
          onChange={setKind}
        />
      </Field>
      <Field label={tr("post.titleField")}>
        <TextField
          value={title}
          onChangeText={setTitle}
          label={tr("post.titleField")}
          maxLength={120}
        />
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
            <View style={{ flexDirection: "row", gap: 12 }}>
              <View style={{ flex: 1 }}>
                <TextField
                  value={start}
                  onChangeText={setStart}
                  label={tr("post.start")}
                  placeholder={tr("post.start")}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  value={end}
                  onChangeText={setEnd}
                  label={tr("post.end")}
                  placeholder={tr("post.end")}
                />
              </View>
            </View>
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
        <TextField
          value={syllabus}
          onChangeText={setSyllabus}
          label={tr("post.syllabus")}
          maxLength={300}
        />
      </Field>
      <Field label={tr("post.note")}>
        <TextField value={note} onChangeText={setNote} label={tr("post.note")} maxLength={300} />
      </Field>
      <Button
        label={
          ctx.online ? tr(ctx.saving ? "post.saving" : "post.submit") : tr("sync.needsInternet")
        }
        disabled={!ctx.online || ctx.saving}
        onPress={() => void submit()}
      />
    </View>
  );
}
