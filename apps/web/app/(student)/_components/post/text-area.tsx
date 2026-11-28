"use client";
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
