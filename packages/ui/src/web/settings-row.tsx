import type { IconName } from "../icon-names";
import type { Tone } from "../theme";
import { cx } from "./cx";
import { Icon } from "./icon";
import { toneClass } from "./tone";

export interface SettingsRowProps {
  title: string;
  subtitle?: string;
  onClick?: () => void;
  /** Leading icon in a tinted square. */
  icon?: IconName;
  tone?: Tone;
}

export function SettingsRow({ title, subtitle, onClick, icon, tone = "accent" }: SettingsRowProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-13 w-full items-center gap-3 border-b border-border px-3.5 py-2.5 text-left last:border-b-0 hover:bg-surface-raised"
    >
      {icon ? (
        <span
          className={cx(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]",
            toneClass[tone],
          )}
        >
          <Icon name={icon} size={17} />
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-body text-body font-semibold text-text">{title}</span>
        {subtitle ? (
          <span className="block font-body text-small text-text-muted">{subtitle}</span>
        ) : null}
      </span>
      <Icon name="chevronRight" size={18} className="shrink-0 text-text-muted" />
    </button>
  );
}
