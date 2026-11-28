"use client";
import Link from "next/link";
import { useState } from "react";
import { oneRow, t, type Locale, type MessageKey } from "@nfe/core";
import { Button } from "@nfe/ui/web";
import { runSync } from "@/lib/offline/runner";
import { createClient } from "@/lib/supabase/client";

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
  const [error, setError] = useState<string | null>(null);

  const remove = async () => {
    if (!window.confirm(`${tr("ac.deleteAsk")}\n${tr("ac.deleteAskBody")}`)) return;
    setBusy(true);
    setError(null);
    const { error: e } = await oneRow(
      createClient()
        .from(table)
        .update({ deleted_at: new Date().toISOString() })
        .eq("id", id)
        .is("deleted_at", null)
        .select("id"),
    );
    setBusy(false);
    if (e) {
      setError(tr(e.code === "42501" ? "post.err.notAllowed" : "post.err.generic"));
      return;
    }
    void runSync("refresh");
  };

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div className="flex gap-2">
        {canEdit && online ? (
          <Link
            href={`/post?edit=${table === "notices" ? "notice" : "event"}:${id}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex h-12 items-center rounded-button border border-border px-5 font-body text-body font-semibold"
          >
            {tr("ac.edit")}
          </Link>
        ) : null}
        <Button
          variant="secondary"
          size="medium"
          icon="trash"
          label={tr(online ? (busy ? "ac.deleting" : "ac.delete") : "sync.needsInternet")}
          disabled={busy || !online}
          onClick={() => void remove()}
        />
      </div>
      {error ? <p className="font-body text-small text-warning">{error}</p> : null}
    </div>
  );
}
