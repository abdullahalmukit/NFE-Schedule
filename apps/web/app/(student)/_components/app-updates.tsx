"use client";
/**
 * Registers the service worker (SYNC-5) and shows "A new version is available
 * — Reload" (UPD-4) when `/api/version` reports another deployment or a new
 * service worker is waiting. The new worker takes over only after Reload.
 */
import { useEffect, useState } from "react";
import { InfoBanner } from "@nfe/ui/web";
import { useStudent } from "@/lib/offline/student-context";

const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

export function AppUpdates() {
  const { tr } = useStudent();
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [newDeploy, setNewDeploy] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    let alive = true;
    void navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(BUILD_ID)}`, { scope: "/" })
      .then((reg) => {
        // A worker from an earlier deployment may already be waiting.
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const next = reg.installing;
          next?.addEventListener("statechange", () => {
            if (alive && next.state === "installed" && navigator.serviceWorker.controller) {
              setWaiting(next);
            }
          });
        });
      })
      .catch(() => undefined);
    let reloading = false;
    const onControl = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControl);
    return () => {
      alive = false;
      navigator.serviceWorker.removeEventListener("controllerchange", onControl);
    };
  }, []);

  useEffect(() => {
    const check = async () => {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        const { id } = (await res.json()) as { id?: string };
        if (id && id !== BUILD_ID) setNewDeploy(true);
      } catch {
        // Offline: check again when the tab comes back.
      }
    };
    void check();
    const onVisible = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  if (!waiting && !newDeploy) return null;
  const reload = () => {
    if (waiting) waiting.postMessage({ type: "SKIP_WAITING" });
    else window.location.reload();
  };
  return (
    <InfoBanner
      icon="refresh"
      tone="accent"
      variant="outlined"
      title={tr("pwa.update")}
      body={tr("pwa.reload")}
      onClick={reload}
    />
  );
}
