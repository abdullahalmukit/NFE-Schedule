"use client";
/**
 * N-6 Post for CRs and teachers (CR-5, AC-2, NT-1), as on the phone: Notice ·
 * Exam / deadline · Class change, to a section they are CR or teacher of;
 * teachers also get the quick alert (FAC-3, flag `faculty_quick_alert`).
 * Needs internet; the server checks the right again (RLS) and notifies the
 * section. `?edit=notice:<id>` / `?edit=event:<id>` edits an existing post
 * (same form, filled in, its section fixed); saving goes back.
 */
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import {
  featureOn,
  fill,
  localIsoDate,
  postTargets,
  type MessageKey,
  type NoticeRow,
} from "@nfe/core";
import { Card, IconButton, InfoBanner, SegmentedControl } from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { useStudent } from "@/lib/offline/student-context";
import { useMe, useRoutineData, useSettings } from "@/lib/offline/use-local";
import { ChangeForm } from "../_components/post/change-form";
import type { PostContext } from "../_components/post/context";
import { EventForm, type EditableEvent } from "../_components/post/event-form";
import { NoticeForm } from "../_components/post/notice-form";
import { Chips } from "../_components/post/chips";
import { Field } from "../_components/post/field";
import { QuickAlertCard } from "../_components/post/quick-alert-card";

type Mode = "notice" | "event" | "change";

export default function PostPage() {
  return (
    <Suspense>
      <Post />
    </Suspense>
  );
}

function Post() {
  const { tr, locale, stage, userId, online } = useStudent();
  const router = useRouter();
  const params = useSearchParams();
  const setting = useSettings();
  const local = useRoutineData();
  const me = useMe();
  const week = setting("week");
  const anySemester = !setting("cr.policy").expire_with_semester;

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

  const edit = params.get("edit") ?? "";
  const [editKind, editId] = edit.split(":");
  const editNotice =
    editKind === "notice"
      ? (local.notices.find((x) => x.id === editId) as unknown as NoticeRow | undefined)
      : undefined;
  const editEvent =
    editKind === "event"
      ? (local.events.find((x) => x.id === editId) as EditableEvent | undefined)
      : undefined;
  const editing = Boolean(edit);
  const editSection = editNotice?.section_id ?? editEvent?.section_id ?? null;

  const [mode, setMode] = useState<Mode>(editKind === "event" ? "event" : "notice");
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const target = editing
    ? targets.find((x) => x.sectionId === editSection)
    : (targets.find((x) => x.sectionId === chosen) ?? targets[0]);

  const ctx: PostContext | null =
    target && userId
      ? {
          sectionId: target.sectionId,
          role: target.role,
          userId,
          local,
          locale,
          today: localIsoDate(new Date()),
          startDay: week.start_day,
          dayNames: locale === "bn" ? week.day_names_bn : week.day_names_en,
          online,
          saving,
          fail: (code) => {
            const key = `post.err.${code}` as MessageKey;
            setMessage({
              ok: false,
              text: tr(key) === key ? tr("post.err.generic") : tr(key),
            });
          },
          send: async (write) => {
            setSaving(true);
            setMessage(null);
            const { error } = await write();
            setSaving(false);
            if (error) {
              setMessage({
                ok: false,
                text: tr(error.code === "42501" ? "post.err.notAllowed" : "post.err.generic"),
              });
              return false;
            }
            void runSync("refresh");
            if (editing) {
              // Always Academics: a link or a new tab may have nothing to go back to.
              router.replace("/academics");
              return true;
            }
            setMessage({
              ok: true,
              text: fill(tr("post.done"), { section: local.names.section(target.sectionId) }),
            });
            return true;
          },
        }
      : null;

  const banner = message ? (
    <InfoBanner
      icon={message.ok ? "check" : "alert"}
      tone={message.ok ? "accent" : "warning"}
      title={message.text}
    />
  ) : null;
  const sectionLine = ctx ? (
    <p className="font-body text-body text-text-muted">
      {tr("post.section")}{" "}
      <span className="font-semibold text-text">{local.names.section(ctx.sectionId)}</span>
    </p>
  ) : null;

  const body = () => {
    if (!ctx || (editing && !editNotice && !editEvent)) {
      return local.loaded ? (
        <Card>
          <p className="font-body text-body text-text-muted">
            {tr(editing ? "post.editGone" : "post.noTargets")}
          </p>
        </Card>
      ) : null;
    }
    if (editing) {
      return (
        <>
          {sectionLine}
          {banner}
          {editNotice ? <NoticeForm ctx={ctx} initial={editNotice} /> : null}
          {editEvent ? <EventForm ctx={ctx} initial={editEvent} /> : null}
        </>
      );
    }
    return (
      <>
        {local.teaching && featureOn(local.flags, "faculty_quick_alert") ? (
          <QuickAlertCard local={local} locale={locale} userId={ctx.userId} online={online} />
        ) : null}
        <SegmentedControl<Mode>
          options={[
            { value: "notice", label: tr("post.notice") },
            { value: "event", label: tr("post.event") },
            { value: "change", label: tr("post.change") },
          ]}
          value={mode}
          onChange={(m) => {
            setMode(m);
            setMessage(null);
          }}
        />
        {targets.length > 1 ? (
          <Field label={tr("post.section")}>
            <Chips
              options={targets.map((x) => ({
                value: x.sectionId,
                label: local.names.section(x.sectionId),
              }))}
              value={ctx.sectionId}
              onChange={(id) => {
                setChosen(id);
                setMessage(null);
              }}
            />
          </Field>
        ) : (
          sectionLine
        )}
        {banner}
        {/* key: a new section starts a clean form. */}
        {mode === "notice" ? <NoticeForm key={ctx.sectionId} ctx={ctx} /> : null}
        {mode === "event" ? <EventForm key={ctx.sectionId} ctx={ctx} /> : null}
        {mode === "change" ? <ChangeForm key={ctx.sectionId} ctx={ctx} /> : null}
      </>
    );
  };

  return (
    <>
      <div className="flex items-center gap-3">
        <IconButton icon="back" label={tr("rt.back")} onClick={() => router.back()} />
        <h1 className="font-display text-heading font-bold">
          {tr(editing ? "post.editTitle" : "post.title")}
        </h1>
      </div>
      {body()}
    </>
  );
}
