/**
 * Error tracking (Sentry free tier, pilot-readiness): one set of options for
 * the web (browser + server) and the phone. Without a DSN nothing is sent, so
 * local development and forks stay silent.
 */
export interface ErrorTrackingOptions {
  dsn: string | undefined;
  enabled: boolean;
  environment: string;
  release: string | undefined;
  /** Never attach cookies, IP addresses or the signed-in user's email. */
  sendDefaultPii: false;
  /** Errors only: no performance tracing on the free tier. */
  tracesSampleRate: 0;
}

export function errorTrackingOptions(input: {
  dsn?: string | null;
  environment?: string | null;
  release?: string | null;
}): ErrorTrackingOptions {
  const dsn = input.dsn?.trim() || undefined;
  return {
    dsn,
    enabled: Boolean(dsn),
    environment: input.environment?.trim() || "development",
    release: input.release?.trim() || undefined,
    sendDefaultPii: false,
    tracesSampleRate: 0,
  };
}
