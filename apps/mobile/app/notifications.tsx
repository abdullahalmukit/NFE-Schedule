import { router } from "expo-router";
import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatClock, formatDay, renderNotification, t, type MessageKey } from "@nfe/core";
import { Button, Card, IconButton, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { useNotifications } from "../src/notifications/notifications-provider";
import { useSettings } from "../src/settings/use-settings";

/** "2026-11-22T07:10:00Z" → "Sun 22 Nov · 01:10" in the phone's time zone. */
function when(iso: string, locale: "en" | "bn"): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${formatDay(day, locale)} · ${formatClock(`${pad(d.getHours())}:${pad(d.getMinutes())}`, locale)}`;
}

/** N-13: notifications with unread dots; tap opens the related screen (NT-3). */
export default function NotificationsScreen() {
  const { locale } = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const n = useNotifications();
  const setting = useSettings();
  const tr = (key: MessageKey) => t(locale, key);
  const templates = setting("notifications.templates");

  const rows = useMemo(
    () => n.list.map((item) => ({ item, text: renderNotification(item, locale, templates) })),
    [n.list, locale, templates],
  );

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 16,
        padding: theme.layout.screenPadding,
        paddingTop: insets.top + 16,
        paddingBottom: insets.bottom + 24,
      }}
      refreshControl={<RefreshControl refreshing={n.loading} onRefresh={() => void n.refresh()} />}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
        <Text variant="heading" header style={{ flex: 1 }}>
          {tr("notif.title")}
        </Text>
      </View>

      {n.saved ? (
        <Text variant="caption" color="warning">
          {tr("notif.saved")}
        </Text>
      ) : null}

      {rows.length === 0 ? (
        <Card>
          <Text color="textMuted">{n.loading ? "" : tr("notif.empty")}</Text>
        </Card>
      ) : (
        <>
          {n.unread > 0 ? (
            <Button
              label={tr("notif.markAll")}
              variant="secondary"
              size="medium"
              onPress={() => void n.markRead(n.list.map((i) => i.id))}
            />
          ) : null}
          <Card padding="md">
            {rows.map(({ item, text }, i) => {
              const unread = !n.isRead(item);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole="button"
                  onPress={() => n.open(item)}
                  style={({ pressed }) => ({
                    flexDirection: "row",
                    gap: 12,
                    paddingVertical: 12,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: theme.color.border,
                    opacity: pressed ? 0.7 : 1,
                  })}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      marginTop: 7,
                      borderRadius: 4,
                      backgroundColor: unread ? theme.color.warning : "transparent",
                    }}
                  />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant={unread ? "bodyBold" : "body"} numberOfLines={2}>
                      {text.title}
                    </Text>
                    {text.body ? (
                      <Text variant="small" color="textMuted" numberOfLines={3}>
                        {text.body}
                      </Text>
                    ) : null}
                    <Text variant="caption" color="textFaint">
                      {when(item.created_at, locale)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </Card>
        </>
      )}
    </ScrollView>
  );
}
