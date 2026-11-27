/**
 * The deployment this server runs (UPD-4). The page knows the id it was built
 * with (`NEXT_PUBLIC_BUILD_ID`); when they differ a new version is out.
 */
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json(
    { id: process.env.NEXT_PUBLIC_BUILD_ID ?? "dev" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
