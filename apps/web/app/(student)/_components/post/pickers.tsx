"use client";
import { useState, type ReactNode } from "react";
import {
  addDays,
  dateLine,
  dayIndexOfDate,
  localDigits,
  t,
  weekDates,
  type Locale,
  type MessageKey,
} from "@nfe/core";
import { Button, ChoiceChip, DateStrip, IconButton, TextField } from "@nfe/ui/web";

/** A labelled block of the post form. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-body text-small font-semibold text-text-muted">{label}</p>
      {children}
    </div>
  );
}

/** Chips in a wrapping row; one may be selected. */
export function Chips<T extends string>(p: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {p.options.map((o) => (
        <ChoiceChip
          key={o.value}
          label={o.label}
          selected={o.value === p.value}
          onClick={() => p.onChange(o.value)}
        />
      ))}
    </div>
  );
}

/** Multi-line text with the same look as the other fields. */
export function TextArea(p: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  maxLength: number;
}) {
  return (
    <textarea
      value={p.value}
      onChange={(e) => p.onChange(e.target.value)}
      aria-label={p.label}
      maxLength={p.maxLength}
      rows={5}
      className="min-h-[120px] rounded-xl border border-border bg-surface px-4 py-3 font-body text-body text-text outline-none focus:border-accent"
    />
  );
}

/** Start and end time typed as HH:MM. */
export function TimeFields(p: {
  start: string;
  end: string;
  onStart: (v: string) => void;
  onEnd: (v: string) => void;
  locale: Locale;
}) {
  const tr = (key: MessageKey) => t(p.locale, key);
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextField
        value={p.start}
        onChange={p.onStart}
        label={tr("post.start")}
        placeholder={tr("post.start")}
      />
      <TextField
        value={p.end}
        onChange={p.onEnd}
        label={tr("post.end")}
        placeholder={tr("post.end")}
      />
    </div>
  );
}

/** Week strip with previous / next week, for picking a date (N-6, as on the phone). */
export function DatePicker(p: {
  value: string;
  onChange: (date: string) => void;
  locale: Locale;
  startDay: number;
  dayNames: readonly string[];
}) {
  const tr = (key: MessageKey) => t(p.locale, key);
  const [, m] = p.value.split("-").map(Number);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <IconButton
          icon="back"
          label={tr("post.weekPrev")}
          onClick={() => p.onChange(addDays(p.value, -7))}
        />
        <p className="flex-1 text-center font-body text-body font-semibold">
          {`${tr(`month.${m}` as MessageKey)} ${localDigits(p.value.slice(0, 4), p.locale)}`}
        </p>
        <IconButton
          icon="chevronRight"
          label={tr("post.weekNext")}
          onClick={() => p.onChange(addDays(p.value, 7))}
        />
      </div>
      <DateStrip
        days={weekDates(p.value, p.startDay).map((d) => ({
          key: d,
          day: localDigits(Number(d.slice(8)), p.locale),
          weekday: tr(`dayShort.${dayIndexOfDate(d)}` as MessageKey).toUpperCase(),
          label: dateLine(d, p.locale, p.dayNames),
        }))}
        selected={p.value}
        onSelect={p.onChange}
      />
    </div>
  );
}

/**
 * Room choice: free rooms first when they are known (RM-1 for posts), any
 * room by search, and "No room" when the room is optional.
 */
export function RoomPicker(p: {
  rooms: { id: string; label: string }[];
  free: string[] | null;
  value: string;
  onChange: (id: string) => void;
  optional?: boolean;
  locale: Locale;
}) {
  const tr = (key: MessageKey) => t(p.locale, key);
  const [q, setQ] = useState("");
  const norm = (s: string) => s.toLowerCase().replace(/[\s\-:]/g, "");
  const freeSet = p.free ? new Set(p.free) : null;
  const shown = (
    q.trim()
      ? p.rooms.filter((r) => norm(r.label).includes(norm(q)))
      : freeSet
        ? p.rooms.filter((r) => freeSet.has(r.id))
        : p.rooms
  ).slice(0, 15);
  const picked = p.rooms.find((r) => r.id === p.value);
  const options = [
    ...(p.optional ? [{ value: "", label: tr("post.noRoom") }] : []),
    ...(picked && !shown.includes(picked) ? [{ value: picked.id, label: picked.label }] : []),
    ...shown.map((r) => ({ value: r.id, label: r.label })),
  ];
  return (
    <div className="flex flex-col gap-2">
      <TextField
        value={q}
        onChange={setQ}
        label={tr("post.searchRoom")}
        placeholder={tr("post.searchRoom")}
        icon="search"
        type="search"
      />
      {freeSet && !q.trim() ? (
        <p className="font-body text-caption text-text-muted">{tr("post.freeRooms")}</p>
      ) : null}
      <Chips options={options} value={p.value} onChange={p.onChange} />
    </div>
  );
}

/** Post / Save button; needs internet. */
export function SubmitButton(p: {
  ctx: { online: boolean; saving: boolean; locale: Locale };
  editing?: boolean;
  onClick: () => void;
}) {
  const tr = (key: MessageKey) => t(p.ctx.locale, key);
  return (
    <Button
      label={
        p.ctx.online
          ? tr(p.ctx.saving ? "post.saving" : p.editing ? "post.save" : "post.submit")
          : tr("sync.needsInternet")
      }
      disabled={!p.ctx.online || p.ctx.saving}
      onClick={p.onClick}
    />
  );
}
