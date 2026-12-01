import { Fragment, type ReactNode } from "react";
import { cx } from "./cx";
import { Icon } from "./icon";

export interface AdminTopBarProps {
  /** Where the page sits, e.g. ["Master data", "Faculty"]; the last entry is the page. */
  trail: string[];
  trailLabel?: string;
  /** Left of the trail, e.g. the menu button on small screens. */
  leading?: ReactNode;
  /** Signed-in name. */
  user: string;
  /** Controls at the right, e.g. a sign-out button. */
  actions?: ReactNode;
}

/** First letters of the first two words ("Abdullah Mukit" → "AM"). */
function initials(name: string) {
  return name
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

/** Admin top bar: page trail on the left, signed-in user and actions on the right. */
export function AdminTopBar({ trail, trailLabel, leading, user, actions }: AdminTopBarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur sm:px-6 lg:px-8">
      {leading}
      <nav aria-label={trailLabel} className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 font-body text-small">
          {trail.map((t, i) => {
            const last = i === trail.length - 1;
            return (
              <Fragment key={`${i}-${t}`}>
                {i > 0 ? (
                  <li aria-hidden="true" className="hidden text-text-faint sm:block">
                    <Icon name="chevronRight" size={14} />
                  </li>
                ) : null}
                <li
                  aria-current={last ? "page" : undefined}
                  className={cx(
                    "truncate",
                    last
                      ? "font-display text-heading font-bold text-text"
                      : "hidden text-text-muted sm:block",
                  )}
                >
                  {t}
                </li>
              </Fragment>
            );
          })}
        </ol>
      </nav>
      <div className="hidden min-w-0 items-center gap-2 sm:flex">
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft font-display text-small font-bold text-accent"
        >
          {initials(user)}
        </span>
        <span className="max-w-48 truncate font-body text-small text-text-muted">{user}</span>
      </div>
      {actions}
    </header>
  );
}
