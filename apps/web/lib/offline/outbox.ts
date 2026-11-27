/**
 * Offline writes for personal data (SYNC-3) in the browser: saved locally at
 * once and queued; the next sync sends the queue in order before pulling.
 */
import { OUTBOX_TABLES, rowKey, type OutboxTable, type Row } from "@nfe/core";
import { tx, type StoredOutbox, type StoredRow } from "./db";
import { emitChange } from "./events";

let seq = 0;

export async function queueWrite(
  table: OutboxTable,
  op: "upsert" | "delete",
  row: Row,
): Promise<void> {
  if (!(OUTBOX_TABLES as readonly string[]).includes(table)) {
    throw new Error(`${table} cannot be changed offline`);
  }
  const now = new Date().toISOString();
  const payload = op === "upsert" ? { ...row, updated_at: now } : { id: row.id };
  await tx(["outbox", "rows"], "readwrite", (t) => {
    t.objectStore("outbox").put({
      id: crypto.randomUUID(),
      tbl: table,
      op,
      payload,
      created_at: now,
      attempts: 0,
      last_error: null,
      seq: seq++,
    } satisfies StoredOutbox);
    const rows = t.objectStore("rows");
    if (op === "upsert") {
      rows.put({
        k: `${table}|${rowKey(table, payload)}`,
        tbl: table,
        data: payload,
      } satisfies StoredRow);
    } else rows.delete(`${table}|${String(row.id)}`);
  });
  emitChange([table]);
}
