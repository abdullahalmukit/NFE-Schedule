import { useMemo, useState } from "react";
import { View } from "react-native";
import {
  classExceptionForm,
  coursesOfSection,
  formatTime,
  freeRoomsAt,
  sectionClassesOn,
  t,
  teacherOfCourse,
  type ExceptionType,
  type MessageKey,
} from "@nfe/core";
import { Button, Text, TextField } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import type { PostContext } from "./context";
import { Chips, DatePicker, Field, RoomPicker } from "./pickers";

const ACTION_LABEL: Record<ExceptionType, MessageKey> = {
  cancelled: "post.cancel",
  rescheduled: "post.reschedule",
  room_change: "post.roomChange",
  makeup: "post.makeup",
};

/**
 * N-6 Class change (CR-5): pick a date, then a class of that day and
 * Cancel / Reschedule / Room change; or add a makeup class (slot or custom
 * time). Free rooms are suggested. The routine itself never changes.
 */
export function ChangeForm({ ctx }: { ctx: PostContext }) {
  const tr = (key: MessageKey) => t(ctx.locale, key);
  const data = ctx.local.data;
  const [date, setDate] = useState(ctx.today);
  const [action, setAction] = useState<ExceptionType>("cancelled");
  const [classId, setClassId] = useState("");
  const [newDate, setNewDate] = useState(ctx.today);
  const [slotId, setSlotId] = useState("");
  const [custom, setCustom] = useState(false);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [roomId, setRoomId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [labGroupId, setLabGroupId] = useState("");
  const [note, setNote] = useState("");

  const time = (v: string) => formatTime(v, "file", ctx.locale);
  const n = ctx.local.names;
  const classes = useMemo(
    () => (data ? sectionClassesOn(data, ctx.sectionId, date) : []),
    [data, ctx.sectionId, date],
  );
  const picked = classes.find((c) => c.slot.id === classId);
  const slots = [...(data?.timeSlots ?? [])].sort((a, b) => a.position - b.position);
  const roomIds = ctx.local.roomList.map((r) => r.id);

  // Free rooms for the time the class will take place.
  const free = useMemo(() => {
    if (!data) return null;
    if (action === "room_change" && picked)
      return freeRoomsAt(data, date, picked.slot.time_slot_id, roomIds);
    if (action === "rescheduled" && slotId) return freeRoomsAt(data, newDate, slotId, roomIds);
    if (action === "makeup" && slotId && !custom) return freeRoomsAt(data, date, slotId, roomIds);
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, action, picked, date, newDate, slotId, custom, ctx.local.roomList]);

  async function submit() {
    if (date < ctx.today || (action === "rescheduled" && newDate < ctx.today))
      return ctx.fail("date");
    const makeup = action === "makeup";
    const parsed = classExceptionForm.safeParse({
      type: action,
      section_id: ctx.sectionId,
      date,
      class_slot_id: makeup ? "" : classId,
      lab_group_id: makeup ? labGroupId : "",
      course_id: makeup ? courseId : "",
      faculty_id:
        makeup && courseId ? teacherOfCourse(ctx.local, ctx.sectionId, courseId, date) : "",
      new_date: action === "rescheduled" ? newDate : "",
      new_time_slot_id: makeup && custom ? "" : slotId,
      new_room_id: action === "cancelled" ? "" : roomId,
      new_start: makeup && custom ? start : "",
      new_end: makeup && custom ? end : "",
      note,
    });
    if (!parsed.success) return ctx.fail(parsed.error.issues[0]?.message ?? "generic");
    const v = parsed.data;
    const ok = await ctx.send(() =>
      supabase.from("class_exceptions").insert({
        ...v,
        // A class keeps its own lab group; a makeup class uses the one chosen.
        lab_group_id: makeup ? v.lab_group_id : (picked?.slot.lab_group_id ?? null),
        created_by: ctx.userId,
      }),
    );
    if (ok) {
      setClassId("");
      setNote("");
    }
  }

  const slotChips = (
    <Chips
      options={slots.map((s) => ({ value: s.id, label: time(s.start_time) }))}
      value={slotId}
      onChange={setSlotId}
    />
  );

  return (
    <View style={{ gap: 20 }}>
      <Field label={tr("post.date")}>
        <DatePicker
          value={date}
          onChange={(d) => {
            setDate(d);
            setClassId("");
            if (newDate < d) setNewDate(d);
          }}
          locale={ctx.locale}
          startDay={ctx.startDay}
          dayNames={ctx.dayNames}
        />
      </Field>

      <Chips
        options={(Object.keys(ACTION_LABEL) as ExceptionType[]).map((a) => ({
          value: a,
          label: tr(ACTION_LABEL[a]),
        }))}
        value={action}
        onChange={(a) => {
          setAction(a);
          setRoomId("");
          setSlotId("");
        }}
      />

      {action !== "makeup" ? (
        <Field label={tr("post.pickClass")}>
          {classes.length ? (
            <Chips
              options={classes.map((c) => ({
                value: c.slot.id,
                label: [
                  time(c.start),
                  n.courseCode(c.slot.course_id),
                  c.slot.lab_group_id ? n.labGroup(c.slot.lab_group_id) : null,
                ]
                  .filter(Boolean)
                  .join(" · "),
              }))}
              value={classId}
              onChange={setClassId}
            />
          ) : (
            <Text variant="small" color="textMuted">
              {tr("post.noClasses")}
            </Text>
          )}
        </Field>
      ) : (
        <>
          <Field label={tr("post.course")}>
            <Chips
              options={coursesOfSection(ctx.local, ctx.sectionId, date)}
              value={courseId}
              onChange={setCourseId}
            />
          </Field>
          {ctx.local.labGroupsOf(ctx.sectionId).length ? (
            <Field label={tr("post.labGroup")}>
              <Chips
                options={[
                  { value: "", label: tr("post.allGroups") },
                  ...ctx.local
                    .labGroupsOf(ctx.sectionId)
                    .map((g) => ({ value: g.id, label: g.name })),
                ]}
                value={labGroupId}
                onChange={setLabGroupId}
              />
            </Field>
          ) : null}
          <Field label={tr("post.slot")}>
            <Chips
              options={[
                { value: "slot", label: tr("post.slot") },
                { value: "custom", label: tr("post.customTime") },
              ]}
              value={custom ? "custom" : "slot"}
              onChange={(v) => setCustom(v === "custom")}
            />
            {custom ? (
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
            ) : (
              slotChips
            )}
          </Field>
        </>
      )}

      {action === "rescheduled" ? (
        <>
          <Field label={tr("post.newDate")}>
            <DatePicker
              value={newDate}
              onChange={setNewDate}
              locale={ctx.locale}
              startDay={ctx.startDay}
              dayNames={ctx.dayNames}
            />
          </Field>
          <Field label={tr("post.slot")}>{slotChips}</Field>
        </>
      ) : null}

      {action !== "cancelled" ? (
        <Field label={tr("post.room")}>
          <RoomPicker
            rooms={ctx.local.roomList}
            free={free}
            value={roomId}
            onChange={setRoomId}
            optional={action !== "room_change"}
            locale={ctx.locale}
          />
        </Field>
      ) : null}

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
