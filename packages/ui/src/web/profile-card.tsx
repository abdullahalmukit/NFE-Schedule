import type { ReactNode } from "react";
import { Avatar } from "./avatar";
import { gradientBg } from "./tone";

export interface ProfileCardProps {
  name: string;
  imageUrl?: string;
  /** Lines under the name, e.g. department, "Batch 61 · Section A". */
  lines: string[];
  /** "View profile" link or button. */
  action?: ReactNode;
  /** Extra content under the card body (guest sign-in). */
  children?: ReactNode;
}

/** Menu profile card on the hero gradient: photo, name, department, batch and "View profile". */
export function ProfileCard({ name, imageUrl, lines, action, children }: ProfileCardProps) {
  return (
    <div
      className="relative overflow-hidden rounded-card p-4 text-white shadow-card"
      style={{ background: gradientBg("hero") }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 h-36 w-36 rounded-full bg-white/10"
      />
      <div className="relative flex items-center gap-3.5">
        <span className="inline-flex shrink-0 rounded-full border-2 border-white/70">
          <Avatar size={60} imageUrl={imageUrl} label={name} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h1 className="truncate font-body text-heading font-semibold">{name}</h1>
          {lines.filter(Boolean).map((l) => (
            <p key={l} className="truncate font-body text-small opacity-90">
              {l}
            </p>
          ))}
        </div>
      </div>
      {action ? <div className="relative mt-3.5">{action}</div> : null}
      {children}
    </div>
  );
}

/** Class names for the white translucent button on a gradient card. */
export const ON_GRADIENT_BUTTON =
  "inline-flex h-10 w-full items-center justify-center rounded-full bg-white/22 font-body text-small font-semibold text-white hover:bg-white/32";
