import { Icon } from "./icon";

export interface FreeTimeBlockProps {
  label: string;
  /** "09:50 – 02:40" */
  range: string;
  /** "4 h 50 min" */
  duration: string;
}

/** Free time between two classes; spans the full width of the day list. */
export function FreeTimeBlock({ label, range, duration }: FreeTimeBlockProps) {
  return (
    <div className="flex w-full items-center gap-2.5 rounded-card border border-dashed border-accent bg-accent-soft px-3 py-2">
      <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full bg-surface text-accent">
        <Icon name="coffee" size={15} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-body text-small font-semibold text-accent">{label}</p>
        <p className="font-body text-small text-text-muted">{range}</p>
      </div>
      <span className="rounded-full bg-accent px-2.5 py-0.5 font-body text-[12px] font-semibold text-on-accent">
        {duration}
      </span>
    </div>
  );
}
