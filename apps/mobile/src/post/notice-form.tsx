import { useState } from "react";
import { View } from "react-native";
import {
  coursesOfSection,
  noticeForm,
  oneRow,
  t,
  type MessageKey,
  type NoticeRow,
} from "@nfe/core";
import { Button, TextField } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import type { PostContext } from "./context";
import { Chips, Field } from "./pickers";

type Target = "section" | "lab_group" | "course";

/**
 * N-6 Notice: to the whole section, one lab group or one course of the section
 * (NT-1). With `initial`, the author edits that notice (no new notification).
 */
export function NoticeForm({ ctx, initial }: { ctx: PostContext; initial?: NoticeRow }) {
  const tr = (key: MessageKey) => t(ctx.locale, key);
  const [target, setTarget] = useState<Target>(
    initial?.scope === "lab_group" || initial?.scope === "course" ? initial.scope : "section",
  );
  const [labGroupId, setLabGroupId] = useState(initial?.lab_group_id ?? "");
  const [courseId, setCourseId] = useState(initial?.course_id ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");

  const groups = ctx.local.labGroupsOf(ctx.sectionId);
  const courses = coursesOfSection(ctx.local, ctx.sectionId, ctx.today);

  async function submit() {
    const parsed = noticeForm.safeParse({
      section_id: ctx.sectionId,
      target,
      lab_group_id: labGroupId,
      course_id: courseId,
      title,
      body,
    });
    if (!parsed.success) return ctx.fail(parsed.error.issues[0]?.message ?? "generic");
    const ok = await ctx.send(() =>
      initial
        ? oneRow(supabase.from("notices").update(parsed.data).eq("id", initial.id).select("id"))
        : supabase
            .from("notices")
            .insert({ ...parsed.data, author_id: ctx.userId, author_role: ctx.role }),
    );
    if (ok && !initial) {
      setTitle("");
      setBody("");
    }
  }

  const targets: { value: Target; label: string }[] = [
    { value: "section", label: tr("post.to.section") },
    ...(groups.length ? [{ value: "lab_group" as const, label: tr("post.to.lab_group") }] : []),
    ...(courses.length ? [{ value: "course" as const, label: tr("post.to.course") }] : []),
  ];

  return (
    <View style={{ gap: 20 }}>
      <Field label={tr("post.to")}>
        <Chips options={targets} value={target} onChange={setTarget} />
        {target === "lab_group" ? (
          <Chips
            options={groups.map((g) => ({ value: g.id, label: g.name }))}
            value={labGroupId}
            onChange={setLabGroupId}
          />
        ) : null}
        {target === "course" ? (
          <Chips options={courses} value={courseId} onChange={setCourseId} />
        ) : null}
      </Field>
      <Field label={tr("post.titleField")}>
        <TextField
          value={title}
          onChangeText={setTitle}
          label={tr("post.titleField")}
          maxLength={120}
        />
      </Field>
      <Field label={tr("post.body")}>
        <TextField
          value={body}
          onChangeText={setBody}
          label={tr("post.body")}
          multiline
          maxLength={2000}
        />
      </Field>
      <Button
        label={
          ctx.online
            ? tr(ctx.saving ? "post.saving" : initial ? "post.save" : "post.submit")
            : tr("sync.needsInternet")
        }
        disabled={!ctx.online || ctx.saving}
        onPress={() => void submit()}
      />
    </View>
  );
}
