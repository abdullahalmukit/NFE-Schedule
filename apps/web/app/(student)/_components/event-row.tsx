"use client";
/** One exam or deadline, drawn like the Academics card (mockup 5). */
import { DateTile, Pill } from "@nfe/ui/web";

export function EventRow(p: {
  month: string;
  day: string;
  title: string;
  meta: string;
  pills: { label: string; tone?: "warning" | "neutral" }[];
  border?: boolean;
}) {
  return (
    <div className={`flex gap-4 py-3 ${p.border ? "border-t border-border" : ""}`}>
      <DateTile month={p.month} day={p.day} />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="line-clamp-2 font-body text-body font-semibold">{p.title}</p>
        {p.meta ? <p className="truncate font-body text-small text-text-muted">{p.meta}</p> : null}
        {p.pills.length ? (
          <div className="flex flex-wrap gap-2">
            {p.pills.map((x) => (
              <Pill key={x.label} label={x.label} tone={x.tone} size="sm" />
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
