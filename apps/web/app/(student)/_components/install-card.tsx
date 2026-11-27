"use client";
/**
 * "Use it like an app": install the PWA (Android / desktop prompt, or the iPhone
 * Share → Add to Home Screen hint) and turn on Web Push (NT-2). Hidden once
 * installed with notifications on. Moves to Settings with web-student-pages.
 */
import { useEffect, useState } from "react";
import type { MessageKey } from "@nfe/core";
import { Button, Card } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";
import { isStandalone, pushState, turnOnPush, type PushState } from "@/lib/offline/push";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const PUSH_TEXT: Partial<Record<PushState, MessageKey>> = {
  on: "pwa.notifyOn",
  blocked: "pwa.notifyBlocked",
  "ios-needs-install": "pwa.notifyIos",
};

export function InstallCard() {
  const { tr } = useStudent();
  const [prompt, setPrompt] = useState<InstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(true);
  const [ios, setIos] = useState(false);
  const [push, setPush] = useState<PushState>("unsupported");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    setInstalled(isStandalone());
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    void pushState().then(setPush);
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPrompt(e as InstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setPrompt(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const canInstall = !installed && (prompt !== null || ios);
  const canPush = push === "off" || push === "blocked" || push === "ios-needs-install";
  if (!canInstall && !canPush) return null;

  const install = async () => {
    if (!prompt) return;
    await prompt.prompt();
    if ((await prompt.userChoice).outcome === "accepted") setInstalled(true);
    setPrompt(null);
  };
  const notify = async () => {
    setBusy(true);
    setError(false);
    try {
      setPush(await turnOnPush());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <div className="flex flex-col gap-3">
        <h2 className="font-body text-body font-semibold">{tr("pwa.app")}</h2>
        {canInstall ? (
          prompt ? (
            <Button label={tr("pwa.install")} variant="secondary" onClick={() => void install()} />
          ) : (
            <p className="font-body text-small text-text-muted">{tr("pwa.installIos")}</p>
          )
        ) : null}
        {push === "off" ? (
          <Button
            label={tr("pwa.notify")}
            variant="secondary"
            icon="bell"
            disabled={busy}
            onClick={() => void notify()}
          />
        ) : PUSH_TEXT[push] && push !== "on" ? (
          <p className="font-body text-small text-text-muted">{tr(PUSH_TEXT[push])}</p>
        ) : null}
        {error ? <p className="font-body text-small text-danger">{tr("pwa.notifyError")}</p> : null}
      </div>
    </Card>
  );
}
