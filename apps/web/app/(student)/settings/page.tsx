"use client";
/**
 * N-14 Settings on the web (ME-7, ME-8): theme, language, install and
 * notifications, reminders note and calendar export (NT-4, ME-4), offline
 * data (size and "Re-download"), version, account. From the Menu each part
 * (theme, language, calendar, about) opens alone with its own title.
 */
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { fill, formatSize, SYNC_TABLES, type Locale, type MessageKey } from "@nfe/core";
import { Button, Card, ChoiceChip } from "@nfe/ui/web";
import { saveLocale } from "@/lib/locale";
import { localDataBytes, resetData } from "@/lib/offline/db";
import { emitChange } from "@/lib/offline/events";
import { useStudent } from "@/lib/offline/student-context";
import { useMe } from "@/lib/offline/use-local";
import { readTheme, saveTheme, type WebTheme } from "@/lib/theme";
import { signOut } from "../../actions";
import { FreshnessLabel } from "../_components/freshness-label";
import { InstallCard } from "../_components/install-card";
import { PageHeader } from "../_components/page-header";
import { CalendarExportCard } from "./calendar-export-card";

const THEMES: WebTheme[] = ["system", "dark", "light"];
const LOCALES: Locale[] = ["en", "bn"];
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

function Caption({ children }: { children: string }) {
  return (
    <h2 className="font-body text-caption font-semibold tracking-wide text-text-muted">
      {children.toUpperCase()}
    </h2>
  );
}

/** One part of Settings, opened on its own from the Menu (`/settings?section=theme`). */
const SECTIONS = {
  theme: "me.theme",
  language: "me.language",
  calendar: "me.calendar",
  about: "me.about",
} as const satisfies Record<string, MessageKey>;
type Section = keyof typeof SECTIONS;

export default function SettingsPage() {
  const { tr, locale, stage, online, refresh } = useStudent();
  const router = useRouter();
  const me = useMe();
  const [theme, setTheme] = useState<WebTheme>("system");
  const [bytes, setBytes] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [langError, setLangError] = useState(false);
  // Read from the address after load (no Suspense boundary needed for useSearchParams).
  const [only, setOnly] = useState<Section | null | undefined>(undefined);
  useEffect(() => {
    const s = new URLSearchParams(window.location.search).get("section");
    setOnly(s && s in SECTIONS ? (s as Section) : null);
  }, []);
  /** Everything without `?section`, else only that part. */
  const show = (s: Section | "install" | "data" | "account") => only !== undefined && (only === null || only === s);

  const measure = useCallback(() => void localDataBytes().then(setBytes), []);
  useEffect(() => {
    setTheme(readTheme());
    measure();
  }, [measure]);

  const pickTheme = (t: WebTheme) => {
    setTheme(t);
    saveTheme(t);
  };
  const pickLocale = async (l: Locale) => {
    if (l === locale) return;
    setLangError(false);
    try {
      await saveLocale(l);
      router.refresh();
    } catch {
      setLangError(true);
    }
  };
  const redownload = async () => {
    if (!window.confirm(`${tr("st.redownload")}\n\n${tr("st.redownloadBody")}`)) return;
    setBusy(true);
    try {
      await resetData();
      emitChange([...SYNC_TABLES, "me"]);
      await refresh();
    } finally {
      setBusy(false);
      measure();
    }
  };

  return (
    <>
      <PageHeader title={tr(only ? SECTIONS[only] : "st.title")} />

      {show("theme") ? (
        <section className="flex flex-col gap-2">
          <Caption>{tr("st.theme")}</Caption>
          <div className="flex gap-2">
            {THEMES.map((t) => (
              <ChoiceChip
                key={t}
                wide
                label={tr(`st.theme.${t}` as MessageKey)}
                selected={theme === t}
                onClick={() => pickTheme(t)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {show("language") ? (
        <section className="flex flex-col gap-2">
          <Caption>{tr("st.language")}</Caption>
          <div className="flex gap-2">
            {LOCALES.map((l) => (
              <ChoiceChip
                key={l}
                wide
                label={tr(`st.lang.${l}` as MessageKey)}
                selected={locale === l}
                onClick={() => void pickLocale(l)}
              />
            ))}
          </div>
          {langError ? (
            <p className="font-body text-small text-danger">{tr("st.langError")}</p>
          ) : null}
        </section>
      ) : null}

      {show("install") ? <InstallCard /> : null}

      {show("calendar") ? <CalendarExportCard /> : null}

      {show("data") ? (
        <section className="flex flex-col gap-2">
          <Caption>{tr("st.data")}</Caption>
          <Card>
            <div className="flex flex-col gap-3">
              <div className="flex flex-col gap-0.5">
                <p className="font-body text-body font-semibold">
                  {bytes === null
                    ? "…"
                    : fill(tr("st.dataSizeWeb"), { size: formatSize(bytes, locale) })}
                </p>
                <FreshnessLabel />
              </div>
              <Button
                label={busy ? tr("st.redownloading") : tr("st.redownload")}
                variant="secondary"
                disabled={busy || !online}
                onClick={() => void redownload()}
              />
            </div>
          </Card>
        </section>
      ) : null}

      {show("about") ? (
        <section className="flex flex-col gap-2">
          <Caption>{tr("st.about")}</Caption>
          <p className="font-body text-body text-text-muted">
            {fill(tr("st.version"), { v: BUILD_ID.slice(0, 12) })}
          </p>
        </section>
      ) : null}

      {show("account") ? (
        <section className="flex flex-col gap-3">
          <Caption>{tr("st.account")}</Caption>
          {stage === "guest" ? (
            <a
              href="/sign-in"
              className="inline-flex h-14 w-full items-center justify-center rounded-button bg-accent px-5 font-body text-body font-semibold text-on-accent"
            >
              {tr("home.signIn")}
            </a>
          ) : (
            <>
              <p className="font-body text-small text-text-muted">
                {fill(tr("home.signedInAs"), { email: me?.email ?? "" })}
              </p>
              <form action={signOut}>
                <Button label={tr("auth.signOut")} variant="secondary" type="submit" />
              </form>
            </>
          )}
        </section>
      ) : null}
    </>
  );
}
