import type { IconName } from "../icon-names";
import { Icon } from "./icon";
import { gradientBg } from "./tone";

export interface NextClassCardProps {
  /** "NEXT CLASS · TOMORROW" */
  caption: string;
  title: string;
  /** "0531-1103 · Theory" */
  subtitle: string;
  /** "08:20 – 09:50" */
  time: string;
  initial: string;
  room: string;
  onClick?: () => void;
}

/** Home hero card on the vibrant gradient (white text passes AA on every stop). */
export function NextClassCard({
  caption,
  title,
  subtitle,
  time,
  initial,
  room,
  onClick,
}: NextClassCardProps) {
  const facts: { icon: IconName; value: string }[] = [
    { icon: "clock", value: time },
    { icon: "user", value: initial },
    { icon: "pin", value: room },
  ];
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative w-full animate-shimmer overflow-hidden rounded-card p-4 text-left text-white shadow-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      style={{ background: gradientBg("hero"), backgroundSize: "200% 200%" }}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-10 -right-8 h-32 w-32 rounded-full bg-white/10"
      />
      <span className="flex items-center gap-1.5 font-body text-caption font-semibold tracking-[0.06em] uppercase opacity-90">
        <Icon name="sparkles" size={14} />
        {caption}
      </span>
      <p className="mt-1.5 line-clamp-2 font-display text-title font-bold">{title}</p>
      <p className="font-body text-small opacity-85">{subtitle}</p>
      <span className="mt-3 flex flex-wrap gap-2">
        {facts
          .filter((f) => f.value)
          .map((f) => (
            <span
              key={f.icon}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/18 px-2.5 py-1 font-body text-small font-semibold"
            >
              <Icon name={f.icon} size={13} />
              {f.value}
            </span>
          ))}
      </span>
    </button>
  );
}
