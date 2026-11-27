import type { IconName } from "../icon-names";
import type { GradientName } from "../theme";
import { Icon } from "./icon";
import { gradientBg } from "./tone";

export interface EmptyStateProps {
  icon: IconName;
  title: string;
  body?: string;
  gradient?: GradientName;
}

/** Friendly empty message (no classes today, nothing here yet) with a gradient badge. */
export function EmptyState({ icon, title, body, gradient = "berry" }: EmptyStateProps) {
  return (
    <div className="flex animate-pop flex-col items-center gap-2.5 rounded-card bg-surface px-4 py-6 text-center shadow-card">
      <span
        className="flex h-14 w-14 items-center justify-center rounded-full text-white"
        style={{ background: gradientBg(gradient) }}
      >
        <Icon name={icon} size={26} />
      </span>
      <p className="font-body text-heading font-semibold text-text">{title}</p>
      {body ? <p className="font-body text-small text-text-muted">{body}</p> : null}
    </div>
  );
}
