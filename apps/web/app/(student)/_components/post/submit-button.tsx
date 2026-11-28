"use client";
import { t, type Locale, type MessageKey } from "@nfe/core";
import { Button } from "@nfe/ui/web";

/** Post / Save button; needs internet. */
export function SubmitButton(p: {
  ctx: { online: boolean; saving: boolean; locale: Locale };
  editing?: boolean;
  onClick: () => void;
}) {
  const tr = (key: MessageKey) => t(p.ctx.locale, key);
  return (
    <Button
      label={
        p.ctx.online
          ? tr(p.ctx.saving ? "post.saving" : p.editing ? "post.save" : "post.submit")
          : tr("sync.needsInternet")
      }
      disabled={!p.ctx.online || p.ctx.saving}
      onClick={p.onClick}
    />
  );
}
