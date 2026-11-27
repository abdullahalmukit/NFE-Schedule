import * as Sentry from "@sentry/nextjs";
import { errorTrackingOptions } from "@nfe/core";

/** Server and edge error tracking (pilot-readiness); off without a DSN. */
export function register() {
  Sentry.init(
    errorTrackingOptions({
      dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      environment: process.env.VERCEL_ENV,
      release: process.env.NEXT_PUBLIC_BUILD_ID,
    }),
  );
}

/** Errors thrown while rendering pages and route handlers. */
export const onRequestError = Sentry.captureRequestError;
