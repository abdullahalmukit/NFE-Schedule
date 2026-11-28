"use client";
import { ChoiceChip } from "@nfe/ui/web";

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
