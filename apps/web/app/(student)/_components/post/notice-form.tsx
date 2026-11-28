"use client";
import { useState } from "react";
import {
  coursesOfSection,
  noticeForm,
  oneRow,
  t,
  type MessageKey,
  type NoticeRow,
} from "@nfe/core";
import { TextField } from "@nfe/ui/web";
import { createClient } from "@/lib/supabase/client";
import type { PostContext } from "./context";
import { Chips } from "./chips";
import { Field } from "./field";
import { SubmitButton } from "./submit-button";
import { TextArea } from "./text-area";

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
    const supabase = createClient();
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
    <div className="flex flex-col gap-5">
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
        <TextField value={title} onChange={setTitle} label={tr("post.titleField")} />
      </Field>
      <Field label={tr("post.body")}>
        <TextArea value={body} onChange={setBody} label={tr("post.body")} maxLength={2000} />
      </Field>
      <SubmitButton ctx={ctx} editing={Boolean(initial)} onClick={() => void submit()} />
    </div>
  );
}
