import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  crDirectory,
  crDirectoryByBatch,
  filterCrDirectory,
  fill,
  localDigits,
  t,
  type MessageKey,
  type SectionCrRow,
} from "@nfe/core";
import { gradientStops, ON_GRADIENT, type GradientName } from "@nfe/ui";
import {
  Avatar,
  Card,
  EmptyState,
  GradientView,
  Icon,
  IconButton,
  Text,
  TextField,
  useTheme,
} from "@nfe/ui/native";
import { CrProfileSheet } from "../src/academics/cr-profile-sheet";
import { useAuth } from "../src/auth/auth-provider";
import { useRoutineData } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";

const GRADIENTS: GradientName[] = ["ocean", "sunset", "forest", "berry", "amber"];

/**
 * Menu → All CRs (N-19): every section's CRs, open to every user, with search,
 * by batch and then section (the viewer's own section is marked). Tapping a CR
 * opens their profile: photo, section, Call / SMS / WhatsApp and Email.
 */
export default function CrsScreen() {
  const { locale, stage } = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const setting = useSettings();
  const tr = (key: MessageKey) => t(locale, key);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<{ cr: SectionCrRow; section: string } | null>(null);
  const anySemester = !setting("cr.policy").expire_with_semester;
  const semesterId = local.data?.semesterId ?? null;
  const ownSection = local.own?.sectionId ?? null;

  const groups = useMemo(
    () => crDirectory(local.sectionCrs, semesterId, local.names.section, anySemester),
    [local.sectionCrs, semesterId, local.names, anySemester],
  );
  const shown = crDirectoryByBatch(
    filterCrDirectory(groups, query),
    local.names.batchOfSection,
    local.names.batch,
  );

  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ backgroundColor: theme.color.bg }}
        contentContainerStyle={{
          gap: 14,
          padding: 16,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 24,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <IconButton icon="back" label={tr("rt.back")} onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <Text variant="heading" header>
              {tr("crl.title")}
            </Text>
            <Text variant="small" color="textMuted">
              {tr("crl.sub")}
              {groups.length
                ? ` · ${fill(tr("crl.count"), { n: localDigits(groups.length, locale) })}`
                : ""}
            </Text>
          </View>
        </View>

        {groups.length ? (
          <Text variant="small" color="textMuted">
            {tr("crl.tap")}
          </Text>
        ) : null}
        {groups.length ? (
          <TextField
            value={query}
            onChangeText={setQuery}
            label={tr("crl.search")}
            placeholder={tr("crl.search")}
            icon="search"
            shape="pill"
          />
        ) : null}

        {!local.loaded ? null : groups.length === 0 ? (
          <EmptyState icon="users" gradient="forest" title={tr("crl.empty")} />
        ) : shown.length === 0 ? (
          <Card>
            <Text color="textMuted">{tr("crl.noMatch")}</Text>
          </Card>
        ) : (
          shown.map((batch) => (
            <View key={batch.batchId || "none"} style={{ gap: 10 }}>
              <Text variant="caption" color="textMuted" header>
                {fill(tr("crl.batch"), { b: batch.label }).toUpperCase()}
              </Text>
              {batch.sections.map((g, gi) => {
                const mine = g.sectionId === ownSection;
                return (
                  <Card
                    key={g.sectionId}
                    style={mine ? { borderWidth: 2, borderColor: theme.color.accent } : undefined}
                  >
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 4,
                      }}
                    >
                      <GradientView
                        colors={gradientStops(GRADIENTS[gi % GRADIENTS.length]!)}
                        style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 }}
                      >
                        <Text variant="smallStrong" rawColor={ON_GRADIENT}>
                          {fill(tr("crl.section"), { s: g.label })}
                        </Text>
                      </GradientView>
                      {mine ? (
                        <Text variant="caption" color="accent">
                          {tr("crl.yours")}
                        </Text>
                      ) : null}
                    </View>
                    {g.crs.map((c) => (
                      <Pressable
                        key={c.user_id}
                        accessibilityRole="button"
                        onPress={() => setOpen({ cr: c, section: g.label })}
                        style={({ pressed }) => ({
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          paddingVertical: 8,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Avatar
                          size={38}
                          imageUrl={c.avatar_url ?? undefined}
                          label={c.full_name ?? ""}
                        />
                        <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                          {c.full_name || "—"}
                        </Text>
                        <Icon name="chevronRight" size={18} color={theme.color.textMuted} />
                      </Pressable>
                    ))}
                  </Card>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      <CrProfileSheet
        cr={open?.cr ?? null}
        sectionLabel={open?.section ?? ""}
        signedIn={stage === "ready"}
        locale={locale}
        onClose={() => setOpen(null)}
      />
    </>
  );
}
