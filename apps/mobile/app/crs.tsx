import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  crDirectory,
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
import { CrContactSheet } from "../src/academics/cr-contact-sheet";
import { useAuth } from "../src/auth/auth-provider";
import { useRoutineData } from "../src/routine/use-routine-data";
import { useSettings } from "../src/settings/use-settings";

const GRADIENTS: GradientName[] = ["ocean", "sunset", "forest", "berry", "amber"];

/**
 * Menu → All CRs: every section's CRs, open to every user (no section limit),
 * with search. The viewer's own section comes first; its CRs open Contact
 * (call, SMS, WhatsApp) when the CR gave a phone (AC-3).
 */
export default function CrsScreen() {
  const { locale } = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const local = useRoutineData();
  const setting = useSettings();
  const tr = (key: MessageKey) => t(locale, key);
  const [query, setQuery] = useState("");
  const [contact, setContact] = useState<SectionCrRow[] | null>(null);
  const anySemester = !setting("cr.policy").expire_with_semester;
  const semesterId = local.data?.semesterId ?? null;
  const ownSection = local.own?.sectionId ?? null;

  const groups = useMemo(() => {
    const all = crDirectory(local.sectionCrs, semesterId, local.names.section, anySemester);
    return [...all].sort(
      (a, b) => Number(b.sectionId === ownSection) - Number(a.sectionId === ownSection),
    );
  }, [local.sectionCrs, semesterId, local.names, anySemester, ownSection]);
  const shown = filterCrDirectory(groups, query);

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
          shown.map((g, gi) => {
            const mine = g.sectionId === ownSection;
            const hasPhone = g.crs.some((c) => c.phone);
            return (
              <Card
                key={g.sectionId}
                style={mine ? { borderWidth: 2, borderColor: theme.color.accent } : undefined}
              >
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 8 }}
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
                  <View
                    key={c.user_id}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingVertical: 6,
                    }}
                  >
                    <Avatar size={34} label={c.full_name ?? ""} />
                    <Text variant="bodyStrong" numberOfLines={1} style={{ flex: 1 }}>
                      {c.full_name || "—"}
                    </Text>
                  </View>
                ))}
                {hasPhone ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setContact(g.crs)}
                    style={({ pressed }) => ({
                      alignSelf: "flex-start",
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                      marginTop: 8,
                      height: 36,
                      paddingHorizontal: 14,
                      borderRadius: 999,
                      backgroundColor: theme.color.accent,
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <Icon name="phone" size={15} color={theme.color.onAccent} />
                    <Text variant="smallStrong" color="onAccent">
                      {tr("ac.contact")}
                    </Text>
                  </Pressable>
                ) : null}
              </Card>
            );
          })
        )}
      </ScrollView>

      <CrContactSheet
        crs={contact ?? []}
        visible={Boolean(contact)}
        locale={locale}
        onClose={() => setContact(null)}
      />
    </>
  );
}
