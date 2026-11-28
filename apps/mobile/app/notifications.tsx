import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Linking, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  departmentNotices,
  fullNotificationBody,
  formatClock,
  formatDay,
  laterIso,
  noticeUnread,
  renderNotification,
  splitLinks,
  t,
  visibleNotices,
  type InboxTab,
  type MessageKey,
  type NoticeRow,
} from "@nfe/core";
import { gradientStops, ON_GRADIENT } from "@nfe/ui";
import {
  Card,
  EmptyState,
  GradientView,
  Icon,
  IconButton,
  Pill,
  SegmentedControl,
  Text,
  useTheme,
} from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { useNotifications } from "../src/notifications/notifications-provider";
import { useRoutineData } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";
import { kvGet, kvSet } from "../src/sync/db";

/** "2026-11-22T07:10:00Z" → "Sun 22 Nov · 01:10" in the phone's time zone. */
function when(iso: string, locale: "en" | "bn"): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return `${formatDay(day, locale)} · ${formatClock(`${pad(d.getHours())}:${pad(d.getMinutes())}`, locale)}`;
}

function Row(p: {
  unread: boolean;
  icon: "bell" | "megaphone";
  title: string;
  body?: string;
  time: string;
  pinned?: string;
  first: boolean;
  expanded: boolean;
  onPress: () => void;
  open?: { label: string; onPress: () => void };
}) {
  const theme = useTheme();
  const lines = p.expanded ? undefined : 3;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ expanded: p.expanded }}
      onPress={p.onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        gap: 12,
        paddingVertical: 12,
        borderTopWidth: p.first ? 0 : 1,
        borderTopColor: theme.color.border,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View>
        <GradientView
          colors={gradientStops(p.icon === "bell" ? "ocean" : "sunset")}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={p.icon} size={16} color={ON_GRADIENT} />
        </GradientView>
        {p.unread ? (
          <View
            style={{
              position: "absolute",
              top: -1,
              right: -1,
              width: 11,
              height: 11,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: theme.color.surface,
              backgroundColor: theme.color.warning,
            }}
          />
        ) : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant={p.unread ? "bodyBold" : "body"} numberOfLines={p.expanded ? undefined : 2}>
          {p.title}
        </Text>
        {p.body ? (
          <Text variant="small" color="textMuted" numberOfLines={lines}>
            {p.expanded
              ? splitLinks(p.body).map((part, i) =>
                  part.url ? (
                    <Text
                      key={i}
                      variant="small"
                      color="accent"
                      accessibilityRole="link"
                      style={{ textDecorationLine: "underline" }}
                      onPress={() => void Linking.openURL(part.url!)}
                    >
                      {part.text}
                    </Text>
                  ) : (
                    part.text
                  ),
                )
              : p.body}
          </Text>
        ) : null}
        {p.expanded && p.open ? (
          <Text
            variant="smallStrong"
            color="accent"
            accessibilityRole="button"
            onPress={p.open.onPress}
          >
            {p.open.label}
          </Text>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text variant="caption" color="textFaint">
            {p.time}
          </Text>
          {p.pinned ? <Pill label={p.pinned} tone="warning" size="sm" /> : null}
        </View>
      </View>
    </Pressable>
  );
}

/**
 * N-13 in two tabs: the user's own notifications (unread dots; tap opens the
 * related screen, NT-3) and the department's notices. Both have "Mark all as
 * read" and "Clear all"; clearing hides items on this phone only.
 */
export default function NotificationsScreen() {
  const { locale, session } = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const n = useNotifications();
  const setting = useSettings();
  const local = useRoutineData();
  const tr = (key: MessageKey) => t(locale, key);
  const templates = setting("notifications.templates");
  const [tab, setTab] = useState<InboxTab>("mine");
  const [expanded, setExpanded] = useState<string | null>(null);
  const toggle = (id: string) => setExpanded((cur) => (cur === id ? null : id));

  // Department notices: read and cleared moments kept on the phone.
  const who = session?.user.id ?? "guest";
  const readKey = `notices.department.read:${who}`;
  const clearKey = `notices.department.cleared:${who}`;
  const [readAt, setReadAt] = useState<string | null>(null);
  const [clearedAt, setClearedAt] = useState<string | null>(null);
  useEffect(() => {
    void kvGet(readKey).then(setReadAt);
    void kvGet(clearKey).then(setClearedAt);
  }, [readKey, clearKey]);

  const rows = useMemo(
    () =>
      n.list.map((item) => {
        const text = renderNotification(item, locale, templates);
        const notices = local.notices as unknown as NoticeRow[];
        return { item, text: { ...text, body: fullNotificationBody(item, text.body, notices) } };
      }),
    [n.list, locale, templates, local.notices],
  );
  const notices = useMemo(
    () =>
      visibleNotices(
        departmentNotices(local.notices as unknown as NoticeRow[], new Date().toISOString()),
        clearedAt,
      ),
    [local.notices, clearedAt],
  );
  const seenAt = laterIso(readAt, clearedAt);
  const deptUnread = notices.filter((x) => noticeUnread(x, seenAt)).length;

  const markAll = async () => {
    if (tab === "mine") {
      await n.markRead(n.list.map((i) => i.id));
      return;
    }
    const at = new Date().toISOString();
    setReadAt(at);
    await kvSet(readKey, at);
  };
  const clearAll = () =>
    Alert.alert(tr("notif.clearAll"), tr("notif.clearConfirm"), [
      { text: tr("cs.close"), style: "cancel" },
      {
        text: tr("notif.clearAll"),
        style: "destructive",
        onPress: () => {
          if (tab === "mine") {
            void n.clearAll();
            return;
          }
          const at = new Date().toISOString();
          setClearedAt(at);
          void kvSet(clearKey, at);
        },
      },
    ]);

  const count = tab === "mine" ? rows.length : notices.length;
  const unread = tab === "mine" ? n.unread : deptUnread;
  const signedIn = Boolean(session);

  const action = (p: {
    icon: "checkAll" | "trash";
    label: string;
    tone: "accent" | "danger";
    disabled: boolean;
    onPress: () => void;
  }) => (
    <Pressable
      accessibilityRole="button"
      disabled={p.disabled}
      onPress={p.onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        height: 36,
        paddingHorizontal: 14,
        borderRadius: 999,
        backgroundColor: p.tone === "accent" ? theme.color.accentSoft : theme.color.dangerSoft,
        opacity: p.disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      <Icon name={p.icon} size={16} color={theme.color[p.tone]} />
      <Text variant="smallStrong" color={p.tone}>
        {p.label}
      </Text>
    </Pressable>
  );

  return (
    <ScrollView
      style={{ backgroundColor: theme.color.bg }}
      contentContainerStyle={{
        gap: 14,
        padding: 16,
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

      <SegmentedControl<InboxTab>
        options={[
          {
            value: "mine",
            label: n.unread ? `${tr("notif.tabMine")} · ${n.unread}` : tr("notif.tabMine"),
          },
          {
            value: "department",
            label: deptUnread ? `${tr("notif.tabDept")} · ${deptUnread}` : tr("notif.tabDept"),
          },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "mine" && !signedIn ? null : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {action({
            icon: "checkAll",
            label: tr("notif.markAll"),
            tone: "accent",
            disabled: !unread,
            onPress: () => void markAll(),
          })}
          {action({
            icon: "trash",
            label: tr("notif.clearAll"),
            tone: "danger",
            disabled: !count,
            onPress: clearAll,
          })}
        </View>
      )}

      {tab === "mine" ? (
        <>
          {n.saved ? (
            <Text variant="caption" color="warning">
              {tr("notif.saved")}
            </Text>
          ) : null}
          {rows.length === 0 ? (
            n.loading ? null : (
              <EmptyState icon="bell" gradient="ocean" title={tr("notif.empty")} />
            )
          ) : (
            <Card padding="md">
              {rows.map(({ item, text }, i) => (
                <Row
                  key={item.id}
                  first={i === 0}
                  unread={!n.isRead(item)}
                  icon="bell"
                  title={text.title}
                  body={text.body || undefined}
                  time={when(item.created_at, locale)}
                  expanded={expanded === item.id}
                  onPress={() => {
                    toggle(item.id);
                    if (!n.isRead(item)) void n.markRead([item.id]);
                  }}
                  open={{ label: tr("notif.open"), onPress: () => n.open(item) }}
                />
              ))}
            </Card>
          )}
        </>
      ) : notices.length === 0 ? (
        <EmptyState icon="megaphone" gradient="sunset" title={tr("notif.deptEmpty")} />
      ) : (
        <Card padding="md">
          {notices.map((x, i) => (
            <Row
              key={x.id}
              first={i === 0}
              unread={noticeUnread(x, seenAt)}
              icon="megaphone"
              title={x.title}
              body={x.body}
              time={when(x.published_at, locale)}
              pinned={x.pinned ? tr("notif.pinned") : undefined}
              expanded={expanded === x.id}
              onPress={() => toggle(x.id)}
            />
          ))}
        </Card>
      )}
    </ScrollView>
  );
}
