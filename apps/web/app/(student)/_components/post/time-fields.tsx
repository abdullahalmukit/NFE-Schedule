"use client";
import { t, type Locale, type MessageKey } from "@nfe/core";
import { TextField } from "@nfe/ui/web";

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
