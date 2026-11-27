/**
 * Daily cron (NF-8): Vercel calls `/api/cron/daily` with
 * `Authorization: Bearer <CRON_SECRET>`. Anything else is refused, and so is
 * every call when the secret is not set on the server.
 */
export function cronAuthorized(header: string | null | undefined, secret: string | undefined) {
  if (!secret || !header) return false;
  const expected = `Bearer ${secret}`;
  if (header.length !== expected.length) return false;
  // Same work for every character so the answer time does not leak the secret.
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= header.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
