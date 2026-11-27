"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { fill, releaseFilePath } from "@nfe/core";
import { cx } from "@nfe/ui/web";
import { createClient } from "@/lib/supabase/client";

export interface ApkUploadProps {
  labels: {
    title: string;
    choose: string;
    help: string;
    uploading: string;
    uploaded: string;
    failed: string;
    notApk: string;
  };
}

/**
 * A-15 APK file (ADM-REL-1): the browser uploads straight to the public
 * app-releases bucket (storage policy: releases area) and puts the path in
 * the hidden `download_path` field of the Add release form.
 */
export function ApkUpload({ labels }: ApkUploadProps) {
  const [path, setPath] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const field = useRef<HTMLInputElement>(null);

  // The form clears itself after a release is added; forget the uploaded file too.
  useEffect(() => {
    const form = field.current?.form;
    if (!form) return;
    const clear = () => {
      setPath("");
      setMessage(null);
    };
    form.addEventListener("reset", clear);
    return () => form.removeEventListener("reset", clear);
  }, []);

  function upload(file: File | undefined) {
    if (!file) return;
    if (!/\.apk$/i.test(file.name)) return setMessage({ ok: false, text: labels.notApk });
    setPath("");
    setMessage({ ok: true, text: labels.uploading });
    start(async () => {
      const target = releaseFilePath(file.name, new Date());
      const { error } = await createClient().storage.from("app-releases").upload(target, file, {
        contentType: "application/vnd.android.package-archive",
        cacheControl: "31536000",
      });
      if (error) return setMessage({ ok: false, text: labels.failed });
      setPath(target);
      setMessage({ ok: true, text: fill(labels.uploaded, { file: file.name }) });
    });
  }

  return (
    <div className="flex flex-col gap-1">
      <span className="font-body text-caption font-semibold text-text-muted">{labels.title}</span>
      <input ref={field} type="hidden" name="download_path" value={path} />
      <label
        className={cx(
          "inline-flex h-10 cursor-pointer items-center self-start rounded-button border border-border px-4 font-body text-small font-semibold text-text hover:bg-surface-raised",
          busy && "pointer-events-none opacity-50",
        )}
      >
        {labels.choose}
        <input
          type="file"
          accept=".apk,application/vnd.android.package-archive"
          className="sr-only"
          disabled={busy}
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </label>
      <span className="font-body text-caption text-text-faint">{labels.help}</span>
      {message ? (
        <span
          role="status"
          className={cx(
            "font-body text-small font-semibold",
            message.ok ? "text-accent" : "text-danger",
          )}
        >
          {message.text}
        </span>
      ) : null}
    </div>
  );
}
