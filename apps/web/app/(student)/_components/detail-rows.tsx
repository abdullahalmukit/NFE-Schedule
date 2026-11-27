"use client";
/** Label on the left, value on the right, rows divided by a line (mockup 4 "Office room"). */
import { Card } from "@nfe/ui/web";

export interface DetailRow {
  label: string;
  value: string;
  /** Makes the value a link (teacher, room, section …). */
  onClick?: () => void;
}

export function DetailRows({ rows }: { rows: DetailRow[] }) {
  if (!rows.length) return null;
  return (
    <Card padding="md">
      {rows.map((r, i) => (
        <div
          key={r.label}
          className={`flex justify-between gap-4 py-3 ${i ? "border-t border-border" : ""}`}
        >
          <span className="font-body text-body text-text-muted">{r.label}</span>
          {r.onClick ? (
            <button
              type="button"
              onClick={r.onClick}
              className="text-right font-body text-body font-semibold text-accent hover:underline"
            >
              {r.value}
            </button>
          ) : (
            <span className="text-right font-body text-body font-semibold">{r.value}</span>
          )}
        </div>
      ))}
    </Card>
  );
}
