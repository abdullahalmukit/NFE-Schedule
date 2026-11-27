/**
 * `SyncRemote` on Supabase, shared by the phone and the web: `sync_pull` for
 * reading, plain upserts / soft deletes for the outbox (RLS checks every row).
 */
import type { OutboxItem, PullResult, SyncRemote, WriteResult } from "./engine";

interface SupabaseError {
  code?: string;
  message: string;
}
interface WriteResponse {
  error: SupabaseError | null;
  status: number;
}

/**
 * The part of a Supabase client the sync uses. The generated client types are
 * per-table generics; the outbox writes any of its tables, so callers pass
 * their client through `as unknown as SyncClient`.
 */
export interface SyncClient {
  rpc(
    fn: "sync_pull",
    args: { p_since: number },
  ): PromiseLike<{ data: unknown; error: SupabaseError | null }>;
  from(table: string): {
    upsert(values: unknown): PromiseLike<WriteResponse>;
    update(values: unknown): { eq(column: string, value: unknown): PromiseLike<WriteResponse> };
  };
}

/**
 * A PostgREST error with a code is the server refusing the write (row-level
 * security, a constraint, a bad value): retrying will not help, so the item is
 * dropped. No code (fetch failed) or a 5xx is the network: keep and retry.
 */
export function classifyWrite(error: SupabaseError | null, status?: number): WriteResult {
  if (!error) return "ok";
  if (status && status >= 500) return "retry";
  return error.code ? "rejected" : "retry";
}

export function supabaseSyncRemote(client: SyncClient): SyncRemote {
  return {
    async pull(since: number): Promise<PullResult> {
      const { data, error } = await client.rpc("sync_pull", { p_since: since });
      if (error) throw new Error(error.message || "network");
      return data as PullResult;
    },

    async write(item: OutboxItem): Promise<WriteResult> {
      try {
        const table = client.from(item.table);
        const res =
          item.op === "upsert"
            ? await table.upsert(item.payload)
            : await table
                .update({ deleted_at: new Date().toISOString() })
                .eq("id", item.payload.id);
        return classifyWrite(res.error, res.status);
      } catch {
        return "retry";
      }
    },
  };
}
