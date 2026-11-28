"use client";
import { useState } from "react";
import { t, type Locale, type MessageKey } from "@nfe/core";
import { TextField } from "@nfe/ui/web";
import { Chips } from "./chips";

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
