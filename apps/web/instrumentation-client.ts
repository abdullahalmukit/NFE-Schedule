import * as Sentry from "@sentry/nextjs";
import { errorTrackingOptions } from "@nfe/core";

// Browser error tracking (pilot-readiness); off without a DSN.
Sentry.init(
  errorTrackingOptions({
    dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
    environment: process.env.NEXT_PUBLIC_VERCEL_ENV,
    release: process.env.NEXT_PUBLIC_BUILD_ID,
  }),
);
