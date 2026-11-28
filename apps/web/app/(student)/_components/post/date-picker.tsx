"use client";
import {
  addDays,
  dateLine,
  dayIndexOfDate,
  localDigits,
  t,
  weekDates,
  type Locale,
  type MessageKey,
} from "@nfe/core";
import { DateStrip, IconButton } from "@nfe/ui/web";

/** Week strip with previous / next week, for picking a date (N-6, as on the phone). */
export function DatePicker(p: {
  value: string;
  onChange: (date: string) => void;
  locale: Locale;
  startDay: number;
  dayNames: readonly string[];
}) {
  const tr = (key: MessageKey) => t(p.locale, key);
  const [, m] = p.value.split("-").map(Number);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <IconButton
          icon="back"
          label={tr("post.weekPrev")}
          onClick={() => p.onChange(addDays(p.value, -7))}
        />
        <p className="flex-1 text-center font-body text-body font-semibold">
          {`${tr(`month.${m}` as MessageKey)} ${localDigits(p.value.slice(0, 4), p.locale)}`}
        </p>
        <IconButton
          icon="chevronRight"
          label={tr("post.weekNext")}
          onClick={() => p.onChange(addDays(p.value, 7))}
        />
      </div>
      <DateStrip
        days={weekDates(p.value, p.startDay).map((d) => ({
          key: d,
          day: localDigits(Number(d.slice(8)), p.locale),
          weekday: tr(`dayShort.${dayIndexOfDate(d)}` as MessageKey).toUpperCase(),
          label: dateLine(d, p.locale, p.dayNames),
        }))}
        selected={p.value}
        onSelect={p.onChange}
      />
    </div>
  );
}
