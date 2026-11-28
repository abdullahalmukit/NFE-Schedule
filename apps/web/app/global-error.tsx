"use client";
import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { t, type Locale } from "@nfe/core";
import { Button } from "@nfe/ui/web";
import { fontVariables } from "./fonts";
import "./globals.css";

const LOCALES: Locale[] = ["bn", "en"];

/**
 * Last-resort page when the root layout itself fails: the error goes to Sentry
 * and the page offers a reload. The language choice is not known here, so the
 * text is shown in both languages.
 */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="bn" className={fontVariables}>
      <body className="flex min-h-screen items-center justify-center bg-bg p-6 antialiased">
        <main className="flex max-w-md flex-col gap-4 text-center">
          {LOCALES.map((l) => (
            <div key={l} lang={l} className="flex flex-col gap-1">
              <h1 className="font-body text-heading font-semibold">{t(l, "crash.title")}</h1>
              <p className="font-body text-body text-text-muted">{t(l, "crash.body")}</p>
            </div>
          ))}
          <Button
            label={`${t("bn", "crash.reload")} · ${t("en", "crash.reload")}`}
            onClick={() => window.location.reload()}
          />
        </main>
      </body>
    </html>
  );
}
