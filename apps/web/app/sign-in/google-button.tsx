"use client";

import { useEffect, useRef } from "react";
import type { Locale } from "@nfe/core";

/**
 * Google's own "Sign in with Google" button (Google Identity Services). Google
 * hands the page an ID token, which the parent passes to Supabase
 * (`signInWithIdToken`, as the phone app does), so the account chooser names
 * this site instead of the Supabase project address. `onUnavailable` runs when
 * Google's script cannot load; the parent then offers the redirect sign-in.
 */
export function GoogleButton(p: {
  clientId: string;
  locale: Locale;
  /** Only this Google Workspace domain is offered (one listed domain). */
  domain: string | null;
  onCredential: (idToken: string, nonce: string) => void;
  onUnavailable: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  // Callbacks change on every render; Google keeps the first one it was given.
  const latest = useRef(p);
  useEffect(() => {
    latest.current = p;
  });

  const { clientId, locale, domain } = p;
  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        await loadScript();
        const google = window.google;
        if (!alive || !box.current || !google) return;
        // Supabase checks the plain nonce against Google's hashed copy in the token.
        const nonce = randomNonce();
        google.accounts.id.initialize({
          client_id: clientId,
          nonce: await sha256Hex(nonce),
          callback: (r) => latest.current.onCredential(r.credential, nonce),
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
          use_fedcm_for_button: true,
          ...(domain ? { hd: domain } : {}),
        });
        const dark = document.documentElement.dataset.theme
          ? document.documentElement.dataset.theme === "dark"
          : window.matchMedia("(prefers-color-scheme: dark)").matches;
        google.accounts.id.renderButton(box.current, {
          type: "standard",
          theme: dark ? "filled_black" : "outline",
          size: "large",
          text: "continue_with",
          shape: "pill",
          logo_alignment: "center",
          width: Math.min(400, Math.max(200, box.current.clientWidth)),
          locale: locale === "bn" ? "bn" : "en",
        });
      } catch {
        if (alive) latest.current.onUnavailable();
      }
    })();
    return () => {
      alive = false;
    };
  }, [clientId, locale, domain]);

  // Google's button is an iframe with a light page: under the dark theme the
  // browser paints its transparent corners white unless the box is light too.
  return <div ref={box} className="flex min-h-11 w-full justify-center [color-scheme:light]" />;
}

const SCRIPT_SRC = "https://accounts.google.com/gsi/client";
let loading: Promise<void> | null = null;

function loadScript(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT_SRC;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      loading = null;
      s.remove();
      reject(new Error("Google sign-in script did not load"));
    };
    document.head.appendChild(s);
  });
  return loading;
}

function randomNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

// The parts of Google Identity Services this page uses.
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(config: {
            client_id: string;
            callback: (response: { credential: string }) => void;
            nonce?: string;
            ux_mode?: "popup" | "redirect";
            auto_select?: boolean;
            itp_support?: boolean;
            use_fedcm_for_button?: boolean;
            hd?: string;
          }): void;
          renderButton(
            parent: HTMLElement,
            options: {
              type?: "standard" | "icon";
              theme?: "outline" | "filled_blue" | "filled_black";
              size?: "large" | "medium" | "small";
              text?: "signin_with" | "signup_with" | "continue_with" | "signin";
              shape?: "rectangular" | "pill" | "circle" | "square";
              logo_alignment?: "left" | "center";
              width?: number;
              locale?: string;
            },
          ): void;
        };
      };
    };
  }
}
