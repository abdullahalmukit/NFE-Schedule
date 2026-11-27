import { Modal, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t, type Locale } from "@nfe/core";
import { Icon, Text, useTheme } from "@nfe/ui/native";

export interface SlotSheetProps {
  open: boolean;
  slots: { id: string; label: string }[];
  value: string | null;
  locale: Locale;
  onPick: (id: string) => void;
  onClose: () => void;
}

/** The time slot list behind the Empty rooms dropdown (RM-1). */
export function SlotSheet({ open, slots, value, locale, onPick, onClose }: SlotSheetProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(locale, "cs.close")}
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)" }}
      />
      <View
        style={{
          maxHeight: "70%",
          backgroundColor: theme.color.bg,
          borderTopLeftRadius: theme.radius.sheet,
          borderTopRightRadius: theme.radius.sheet,
        }}
      >
        <View
          style={{
            alignSelf: "center",
            width: 40,
            height: 4,
            borderRadius: 2,
            marginTop: 8,
            backgroundColor: theme.color.border,
          }}
        />
        <ScrollView
          contentContainerStyle={{
            gap: 4,
            padding: theme.layout.screenPadding,
            paddingBottom: insets.bottom + 24,
          }}
        >
          <Text variant="heading" header style={{ marginBottom: 8 }}>
            {t(locale, "rm.pickSlot")}
          </Text>
          {slots.map((s) => {
            const active = s.id === value;
            return (
              <Pressable
                key={s.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => {
                  onPick(s.id);
                  onClose();
                }}
                style={({ pressed }) => ({
                  height: 56,
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  paddingHorizontal: 16,
                  borderRadius: 16,
                  backgroundColor: active
                    ? theme.color.accentSoft
                    : pressed
                      ? theme.color.surfaceRaised
                      : theme.color.surface,
                })}
              >
                <Text variant="bodyStrong" color={active ? "accent" : "text"}>
                  {s.label}
                </Text>
                {active ? <Icon name="check" size={20} color={theme.color.accent} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Modal>
  );
}
