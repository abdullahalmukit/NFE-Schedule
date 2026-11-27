import type { Metadata } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import { DEFAULT_LOCALE, t } from "@nfe/core";
import { getAppState } from "@/lib/app-state";
import { THEME_COOKIE } from "@/lib/theme";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: t(DEFAULT_LOCALE, "app.name"),
  description: t(DEFAULT_LOCALE, "app.tagline"),
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const { locale } = await getAppState();
  // Settings → Theme (ME-8): dark or light from the cookie; none = follow the system.
  const theme = (await cookies()).get(THEME_COOKIE)?.value;
  return (
    <html
      lang={locale}
      className={fontVariables}
      data-theme={theme === "dark" || theme === "light" ? theme : undefined}
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
