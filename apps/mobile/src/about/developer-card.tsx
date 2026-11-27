import { Image, Linking, Pressable, View } from "react-native";
import { DEVELOPER, t, type DeveloperLinkKind, type Locale, type MessageKey } from "@nfe/core";
import { gradientStops, ON_GRADIENT, type GradientName, type IconName } from "@nfe/ui";
import { GradientView, Icon, Text, useTheme } from "@nfe/ui/native";

const LINKS: Record<DeveloperLinkKind, { icon: IconName; label: MessageKey; bg: GradientName }> = {
  portfolio: { icon: "globe", label: "about.portfolio", bg: "forest" },
  email: { icon: "mail", label: "about.email", bg: "sunset" },
  linkedin: { icon: "linkedin", label: "about.linkedin", bg: "ocean" },
  github: { icon: "github", label: "about.github", bg: "berry" },
};

const WHITE = ON_GRADIENT;
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Metro bundles images through require.
const DEVELOPER_PHOTO = require("../../assets/developer.jpg") as number;

/** Menu → About us: the developer's card; every link opens its app or the browser. */
export function DeveloperCard({ locale }: { locale: Locale }) {
  const theme = useTheme();
  const tr = (key: MessageKey) => t(locale, key);
  const rows = [DEVELOPER.links.slice(0, 2), DEVELOPER.links.slice(2, 4)];
  return (
    <View style={{ gap: 8 }}>
      <Text variant="caption" color="textMuted">
        {tr("about.title")}
      </Text>
      <View
        style={{
          borderRadius: theme.radius.card,
          overflow: "hidden",
          backgroundColor: theme.color.surface,
        }}
      >
        <GradientView
          colors={gradientStops("berry")}
          style={{ flexDirection: "row", alignItems: "center", gap: 14, padding: 16 }}
        >
          <Image
            source={DEVELOPER_PHOTO}
            accessibilityLabel={DEVELOPER.name}
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              borderWidth: 2,
              borderColor: "rgba(255,255,255,0.8)",
            }}
          />
          <View style={{ flex: 1 }}>
            <Text variant="caption" rawColor={WHITE} style={{ opacity: 0.9 }}>
              {tr("about.developer")}
            </Text>
            <Text variant="heading" rawColor={WHITE}>
              {DEVELOPER.name}
            </Text>
            <Text variant="small" rawColor={WHITE} style={{ opacity: 0.9 }}>
              {DEVELOPER.department}
            </Text>
            <Text variant="small" rawColor={WHITE} style={{ opacity: 0.9 }}>
              {DEVELOPER.university}
            </Text>
          </View>
        </GradientView>
        <View style={{ padding: 12, gap: 8 }}>
          {rows.map((row) => (
            <View key={row[0]!.kind} style={{ flexDirection: "row", gap: 8 }}>
              {row.map((l) => {
                const meta = LINKS[l.kind];
                return (
                  <Pressable
                    key={l.kind}
                    accessibilityRole="link"
                    accessibilityLabel={`${tr(meta.label)}: ${l.label}`}
                    onPress={() => void Linking.openURL(l.url)}
                    style={({ pressed }) => ({
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      padding: 10,
                      borderRadius: 16,
                      backgroundColor: theme.color.surfaceRaised,
                      opacity: pressed ? 0.8 : 1,
                    })}
                  >
                    <GradientView
                      colors={gradientStops(meta.bg)}
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 12,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon name={meta.icon} size={17} color={WHITE} />
                    </GradientView>
                    <View style={{ flex: 1 }}>
                      <Text variant="smallStrong">{tr(meta.label)}</Text>
                      <Text variant="small" color="textMuted" numberOfLines={1}>
                        {l.kind === "linkedin" || l.kind === "github"
                          ? tr("about.profile")
                          : l.label}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}
