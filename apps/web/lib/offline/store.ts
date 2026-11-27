/** `SyncStore` on IndexedDB (see `@nfe/core` sync engine). */
import type { OutboxItem, OutboxTable, SyncStore } from "@nfe/core";
import { dataEpoch, done, getState, tx, type StoredOutbox, type StoredRow } from "./db";

export const idbStore: SyncStore = {
  getState,

  epoch: dataEpoch,

  async applyPull(changes, me, serverVersion, at, epoch) {
    // The data was cleared (another account) while this pull ran: drop it.
    if (epoch !== undefined && epoch !== dataEpoch()) return false;
    await tx(["rows", "kv"], "readwrite", (t) => {
      const rows = t.objectStore("rows");
      for (const c of changes) {
        for (const u of c.upserts) {
          rows.put({ k: `${c.table}|${u.key}`, tbl: c.table, data: u.row } satisfies StoredRow);
        }
        for (const key of c.deletes) rows.delete(`${c.table}|${key}`);
      }
      const kv = t.objectStore("kv");
      if (me) kv.put(me, "me");
      else kv.delete("me");
      kv.put(
        {
          server_version: serverVersion,
          last_success_at: at,
          last_attempt_at: at,
          last_error: null,
        },
        "sync_state",
      );
    });
    return true;
  },

  async recordFailure(error, at) {
    const state = await getState();
    await tx(["kv"], "readwrite", (t) =>
      done(
        t.objectStore("kv").put({ ...state, last_attempt_at: at, last_error: error }, "sync_state"),
      ),
    );
  },

  async listOutbox(): Promise<OutboxItem[]> {
    const items = (await tx(["outbox"], "readonly", (t) =>
      done(t.objectStore("outbox").getAll()),
    )) as StoredOutbox[];
    return items
      .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.seq - b.seq)
      .map((r) => ({
        id: r.id,
        table: r.tbl as OutboxTable,
        op: r.op,
        payload: r.payload,
        created_at: r.created_at,
        attempts: r.attempts,
        last_error: r.last_error,
      }));
  },

  async removeOutbox(id) {
    await tx(["outbox"], "readwrite", (t) => done(t.objectStore("outbox").delete(id)));
  },

  async bumpOutbox(id, error) {
    await tx(["outbox"], "readwrite", async (t) => {
      const s = t.objectStore("outbox");
      const item = (await done(s.get(id))) as StoredOutbox | undefined;
      if (item) s.put({ ...item, attempts: item.attempts + 1, last_error: error });
    });
  },
};
