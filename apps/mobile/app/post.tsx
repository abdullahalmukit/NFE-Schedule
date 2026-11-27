import { router } from "expo-router";
import { useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { featureOn, fill, localIsoDate, postTargets, t, type MessageKey } from "@nfe/core";
import { Card, IconButton, InfoBanner, SegmentedControl, Text, useTheme } from "@nfe/ui/native";
import { useAuth } from "../src/auth/auth-provider";
import { ChangeForm } from "../src/post/change-form";
import type { PostContext } from "../src/post/context";
import { EventForm } from "../src/post/event-form";
import { NoticeForm } from "../src/post/notice-form";
import { QuickAlertCard } from "../src/post/quick-alert-card";
import { Chips, Field } from "../src/post/pickers";
import { useRoutineData } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";
import { runSync } from "../src/sync/runner";
import { useSync } from "../src/sync/sync-provider";

type Mode = "notice" | "event" | "change";

/**
 * N-6 Post for CRs and teachers (CR-5, AC-2, NT-1): Notice · Exam / deadline ·
 * Class change, to a section they are CR or teacher of; teachers also get the
 * one-tap quick alert (FAC-3, flag `faculty_quick_alert`). Needs internet; the
 * server checks the right again (RLS) and notifies the section.
 */
export default function PostScreen() {
  const auth = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const sync = useSync();
  const setting = useSettings();
  const local = useRoutineData();
  const locale = auth.locale;
  const tr = (key: MessageKey) => t(locale, key);
  const week = setting("week");
  const anySemester = !setting("cr.policy").expire_with_semester;

  const targets = useMemo(
    () =>
      auth.stage === "ready" && local.data
        ? postTargets({
            userId: auth.session?.user.id ?? null,
            facultyId: auth.profile?.faculty_id ?? null,
            semesterId: local.data.semesterId,
            anySemester,
            sectionCrs: local.sectionCrs,
            versions: local.data.versions,
            slots: local.data.slots,
          })
        : [],
    [auth.stage, auth.session, auth.profile, local.data, local.sectionCrs, anySemester],
  );

  const [mode, setMode] = useState<Mode>("notice");
  const [chosen, setChosen] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const target = targets.find((x) => x.sectionId === chosen) ?? targets[0];
  const userId = auth.session?.user.id;

  const ctx: PostContext | null =
    target && userId
      ? {
          sectionId: target.sectionId,
          role: target.role,
          userId,
          local,
          locale,
          today: localIsoDate(new Date()),
          startDay: week.start_day,
          dayNames: locale === "bn" ? week.day_names_bn : week.day_names_en,
          online: sync.online,
          saving,
          fail: (code) => {
            const key = `post.err.${code}` as MessageKey;
            setMessage({
              ok: false,
              text: t(locale, key) === key ? tr("post.err.generic") : t(locale, key),
            });
          },
          send: async (insert) => {
            setSaving(true);
            setMessage(null);
            const { error } = await insert();
            setSaving(false);
            if (error) {
              setMessage({
                ok: false,
                text: tr(error.code === "42501" ? "post.err.notAllowed" : "post.err.generic"),
              });
              return false;
            }
            setMessage({
              ok: true,
              text: fill(tr("post.done"), { section: local.names.section(target.sectionId) }),
            });
            void runSync("refresh");
            return true;
          },
        }
      : null;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: theme.color.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          gap: 20,
          padding: theme.layout.screenPadding,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 32,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
          <Text variant="heading" header>
            {tr("post.title")}
          </Text>
        </View>

        {!ctx ? (
          local.loaded ? (
            <Card>
              <Text color="textMuted">{tr("post.noTargets")}</Text>
            </Card>
          ) : null
        ) : (
          <>
            {local.teaching && featureOn(local.flags, "faculty_quick_alert") ? (
              <QuickAlertCard
                local={local}
                locale={locale}
                userId={ctx.userId}
                online={sync.online}
              />
            ) : null}
            <SegmentedControl<Mode>
              options={[
                { value: "notice", label: tr("post.notice") },
                { value: "event", label: tr("post.event") },
                { value: "change", label: tr("post.change") },
              ]}
              value={mode}
              onChange={(m) => {
                setMode(m);
                setMessage(null);
              }}
            />

            {targets.length > 1 ? (
              <Field label={tr("post.section")}>
                <Chips
                  options={targets.map((x) => ({
                    value: x.sectionId,
                    label: local.names.section(x.sectionId),
                  }))}
                  value={ctx.sectionId}
                  onChange={(id) => {
                    setChosen(id);
                    setMessage(null);
                  }}
                />
              </Field>
            ) : (
              <Text color="textMuted">
                {tr("post.section")}{" "}
                <Text variant="bodyStrong">{local.names.section(ctx.sectionId)}</Text>
              </Text>
            )}

            {message ? (
              <InfoBanner
                icon={message.ok ? "check" : "alert"}
                tone={message.ok ? "accent" : "warning"}
                title={message.text}
              />
            ) : null}

            {/* key: a new section starts a clean form. */}
            {mode === "notice" ? <NoticeForm key={ctx.sectionId} ctx={ctx} /> : null}
            {mode === "event" ? <EventForm key={ctx.sectionId} ctx={ctx} /> : null}
            {mode === "change" ? <ChangeForm key={ctx.sectionId} ctx={ctx} /> : null}
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
