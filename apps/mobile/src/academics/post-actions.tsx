import { router } from "expo-router";
import { useState } from "react";
import { Alert, View } from "react-native";
import { t, type Locale, type MessageKey } from "@nfe/core";
import { Button } from "@nfe/ui/native";
import { supabase } from "../lib/supabase";
import { runSync } from "../sync/runner";

/**
 * Edit / Delete under an expanded notice or exam the user may change (their
 * own notice; an exam of a section they post to). Delete sets `deleted_at`
 * (synced rows are never removed) and asks first. Both need internet.
 */
export function PostActions({
  table,
  id,
  canEdit,
  online,
  locale,
}: {
  table: "notices" | "academic_events";
  id: string;
  canEdit: boolean;
  online: boolean;
  locale: Locale;
}) {
  const tr = (key: MessageKey) => t(locale, key);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    const { data, error } = await supabase
      .from(table)
      .update({ deleted_at: new Date().toISOString() })
      .eq("id", id)
      .is("deleted_at", null)
      .select("id");
    setBusy(false);
    if (error || !data?.length) {
      Alert.alert(tr(error ? "post.err.generic" : "post.err.notAllowed"));
      return;
    }
    void runSync("refresh");
  };

  const ask = () => {
    if (!online) return Alert.alert(tr("sync.needsInternet"));
    Alert.alert(tr("ac.deleteAsk"), tr("ac.deleteAskBody"), [
      { text: tr("md.cancel"), style: "cancel" },
      { text: tr("ac.delete"), style: "destructive", onPress: () => void remove() },
    ]);
  };

  return (
    <View style={{ flexDirection: "row", gap: 8, marginTop: 8 }}>
      {canEdit ? (
        <Button
          variant="secondary"
          size="medium"
          label={tr("ac.edit")}
          disabled={!online || busy}
          onPress={() =>
            router.push(`/post?edit=${table === "notices" ? "notice" : "event"}:${id}`)
          }
        />
      ) : null}
      <Button
        variant="secondary"
        size="medium"
        icon="trash"
        label={tr(busy ? "ac.deleting" : "ac.delete")}
        disabled={busy}
        onPress={ask}
      />
    </View>
  );
}
