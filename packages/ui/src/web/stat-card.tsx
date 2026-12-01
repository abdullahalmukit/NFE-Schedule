import type { IconName } from "../icon-names";
import type { Tone } from "../theme";
import { cx } from "./cx";
import { Icon } from "./icon";
import { toneClass } from "./tone";

export interface StatCardProps {
  value: string;
  label: string;
  /** Accent value, e.g. "0" clashes. */
  highlight?: boolean;
  /** Small icon chip at the top right (admin dashboard). */
  icon?: IconName;
  iconTone?: Tone;
}

export function StatCard({ value, label, highlight, icon, iconTone = "accent" }: StatCardProps) {
  return (
    <div className="flex h-full items-start justify-between gap-3 rounded-card bg-surface p-5 shadow-card">
      <div className="min-w-0">
        <p
          className={cx(
            "font-display text-display font-bold",
            highlight ? "text-accent" : "text-text",
          )}
        >
          {value}
        </p>
        <p className="font-body text-small text-text-muted">{label}</p>
      </div>
      {icon ? (
        <span
          aria-hidden="true"
          className={cx(
            "hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:inline-flex",
            toneClass[iconTone],
          )}
        >
          <Icon name={icon} size={20} />
        </span>
      ) : null}
    </div>
  );
}
