import { Link, router } from "expo-router";
import { View } from "react-native";
import { crApplyRules, featureOn, fill, t, type MessageKey } from "@nfe/core";
import { Button, MenuTile, Text } from "@nfe/ui/native";
import { useAuth } from "../../src/auth/auth-provider";
import { ComingSoon } from "../../src/components/coming-soon";
import { useRoutineData } from "../../src/routine/use-routine-data";
import { useSettings } from "../../src/settings/use-settings";

/**
 * Until `student-menu` builds screen 7: the account actions that used to sit
 * on Home (change class, sign in / out, developer gallery) and the faculty
 * directory tile.
 */
export default function MenuTab() {
  const auth = useAuth();
  const tr = (key: MessageKey) => t(auth.locale, key);
  const student = auth.stage === "ready" && auth.profile?.account_type === "student";
  const setting = useSettings();
  const local = useRoutineData();
  const canApply = crApplyRules(setting("cr.policy"), featureOn(local.flags, "cr_apply")) !== null;

  return (
    <ComingSoon title="tab.menu">
      <MenuTile
        icon="contact"
        label={tr("dir.title")}
        tone="warning"
        onPress={() => router.push("/faculty")}
      />
      {student && canApply ? (
        <MenuTile
          icon="users"
          label={tr("cra.title")}
          tone="accent"
          onPress={() => router.push("/apply-cr")}
        />
      ) : null}
      {student ? (
        <Link href="/choose-class?change=1">
          <Text variant="smallStrong" color="accent">
            {tr("onb.change")}
          </Text>
        </Link>
      ) : null}

      {auth.stage === "guest" ? (
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {tr("home.guest")}
          </Text>
          <Button label={tr("home.signIn")} onPress={() => void auth.leaveGuest()} />
        </View>
      ) : (
        <View style={{ gap: 12 }}>
          <Text variant="small" color="textMuted">
            {fill(tr("home.signedInAs"), { email: auth.profile?.email ?? "" })}
          </Text>
          <Button
            label={tr("auth.signOut")}
            variant="secondary"
            onPress={() => void auth.signOut()}
          />
        </View>
      )}

      {__DEV__ ? (
        <Link href="/dev/ui" style={{ alignSelf: "center", padding: 12 }}>
          {/* Developer-only entry to the component gallery. */}
          <Text variant="smallStrong" color="accent">
            /dev/ui
          </Text>
        </Link>
      ) : null}
    </ComingSoon>
  );
}
