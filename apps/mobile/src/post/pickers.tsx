import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import {
  addDays,
  dayIndexOfDate,
  localDigits,
  t,
  weekDates,
  type Locale,
  type MessageKey,
} from "@nfe/core";
import { ChoiceChip, DateStrip, Icon, Text, TextField, useTheme } from "@nfe/ui/native";
import { dateLine } from "../routine/dates";

/** A labelled block of the post form. */
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="smallStrong" color="textMuted">
        {label}
      </Text>
      {children}
    </View>
  );
}

/** Chips in a wrapping row; one may be selected. */
export function Chips<T extends string>(p: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {p.options.map((o) => (
        <ChoiceChip
          key={o.value}
          label={o.label}
          selected={o.value === p.value}
          onPress={() => p.onChange(o.value)}
        />
      ))}
    </View>
  );
}

/** Week strip with previous / next week, for picking a date (N-6). */
export function DatePicker(p: {
  value: string;
  onChange: (date: string) => void;
  locale: Locale;
  startDay: number;
  dayNames: readonly string[];
}) {
  const theme = useTheme();
  const tr = (key: MessageKey) => t(p.locale, key);
  const [, m] = p.value.split("-").map(Number);
  const arrow = (delta: number, label: MessageKey) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={tr(label)}
      onPress={() => p.onChange(addDays(p.value, delta))}
      style={{
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.color.surfaceRaised,
        transform: delta > 0 ? [{ rotate: "180deg" }] : undefined,
      }}
    >
      <Icon name="back" size={20} color={theme.color.text} />
    </Pressable>
  );
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        {arrow(-7, "post.weekPrev")}
        <Text variant="bodyStrong" style={{ flex: 1, textAlign: "center" }}>
          {`${tr(`month.${m}` as MessageKey)} ${localDigits(p.value.slice(0, 4), p.locale)}`}
        </Text>
        {arrow(7, "post.weekNext")}
      </View>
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
    </View>
  );
}

/**
 * Room choice: free rooms first when they are known (RM-1 for posts), any
 * room by search, and "No room" when the room is optional.
 */
export function RoomPicker(p: {
  rooms: { id: string; label: string }[];
  free: string[] | null;
  value: string;
  onChange: (id: string) => void;
  optional?: boolean;
  locale: Locale;
}) {
  const tr = (key: MessageKey) => t(p.locale, key);
  const [q, setQ] = useState("");
  const norm = (s: string) => s.toLowerCase().replace(/[\s\-:]/g, "");
  const freeSet = p.free ? new Set(p.free) : null;
  const shown = (
    q.trim()
      ? p.rooms.filter((r) => norm(r.label).includes(norm(q)))
      : freeSet
        ? p.rooms.filter((r) => freeSet.has(r.id))
        : p.rooms
  ).slice(0, 15);
  const picked = p.rooms.find((r) => r.id === p.value);
  const options = [
    ...(p.optional ? [{ value: "", label: tr("post.noRoom") }] : []),
    ...(picked && !shown.includes(picked) ? [{ value: picked.id, label: picked.label }] : []),
    ...shown.map((r) => ({ value: r.id, label: r.label })),
  ];
  return (
    <View style={{ gap: 8 }}>
      <TextField
        value={q}
        onChangeText={setQ}
        label={tr("post.searchRoom")}
        placeholder={tr("post.searchRoom")}
        icon="search"
      />
      {freeSet && !q.trim() ? (
        <Text variant="caption" color="textMuted">
          {tr("post.freeRooms")}
        </Text>
      ) : null}
      <Chips options={options} value={p.value} onChange={p.onChange} />
    </View>
  );
}
