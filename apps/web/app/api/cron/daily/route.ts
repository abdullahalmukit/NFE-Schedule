import * as Sentry from "@sentry/nextjs";
import { cronAuthorized } from "@nfe/core";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Daily job (NF-8), scheduled in `vercel.json`: `daily_maintenance` archives
 * superseded routine versions, ends CR terms after the semester and keeps the
 * free Supabase project from pausing.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const { data, error } = await createAdminClient().rpc("daily_maintenance");
  if (error) {
    Sentry.captureException(new Error(`daily_maintenance failed: ${error.message}`));
    return Response.json({ ok: false, error: error.message }, { status: 500 });
  }
  return Response.json({ ok: true, result: data }, { headers: { "Cache-Control": "no-store" } });
}
