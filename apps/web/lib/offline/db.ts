/**
 * The browser's local database (SYNC-5): IndexedDB with the same layout as
 * the phone's SQLite — every synced row as JSON keyed by (table, row key),
 * the sync state, the outbox and a small key-value store. Pages load the rows
 * they need and compute with `@nfe/core` (docs/SYNC_AND_OFFLINE.md §6).
 */
import type { SyncState } from "@nfe/core";

const NAME = "nfe";
/** Bump when the layout changes; the stores are recreated and everything downloads again. */
const VERSION = 1;

export interface StoredRow {
  /** `${table}|${key}` */
  k: string;
  tbl: string;
  data: Record<string, unknown>;
}

export interface StoredOutbox {
  id: string;
  tbl: string;
  op: "upsert" | "delete";
  payload: Record<string, unknown>;
  created_at: string;
  attempts: number;
  last_error: string | null;
  /** Insertion order within the same `created_at`. */
  seq: number;
}

const EMPTY_STATE: SyncState = {
  server_version: 0,
  last_success_at: null,
  last_attempt_at: null,
  last_error: null,
};

let opening: Promise<IDBDatabase> | null = null;

export function db(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      for (const s of [...d.objectStoreNames]) d.deleteObjectStore(s);
      d.createObjectStore("rows", { keyPath: "k" }).createIndex("tbl", "tbl");
      d.createObjectStore("outbox", { keyPath: "id" });
      d.createObjectStore("kv");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return opening;
}

/** A request as a promise. */
export function done<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/** Runs `work` in one transaction and resolves when it commits. */
export async function tx<T>(
  stores: string[],
  mode: IDBTransactionMode,
  work: (t: IDBTransaction) => T | Promise<T>,
): Promise<T> {
  const t = (await db()).transaction(stores, mode);
  const committed = new Promise<void>((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error ?? new Error("aborted"));
  });
  const result = await work(t);
  await committed;
  return result;
}

export async function kvGet<T>(key: string): Promise<T | null> {
  const v = await tx(["kv"], "readonly", (t) => done(t.objectStore("kv").get(key)));
  return (v as T | undefined) ?? null;
}

export async function kvSet(key: string, value: unknown): Promise<void> {
  await tx(["kv"], "readwrite", (t) => done(t.objectStore("kv").put(value, key)));
}

export async function getState(): Promise<SyncState> {
  return (await kvGet<SyncState>("sync_state")) ?? EMPTY_STATE;
}

/** Every row of a synced table. */
export async function loadTable<T = Record<string, unknown>>(table: string): Promise<T[]> {
  const rows = await tx(["rows"], "readonly", (t) =>
    done(t.objectStore("rows").index("tbl").getAll(table)),
  );
  return (rows as StoredRow[]).map((r) => r.data as T);
}

let epoch = 0;

/** Goes up on every `resetData`; a pull begun before a reset is not saved. */
export function dataEpoch(): number {
  return epoch;
}

/** Forget synced rows so the next sync downloads everything (the outbox stays). */
export async function resetData(): Promise<void> {
  epoch += 1;
  await tx(["rows", "kv"], "readwrite", (t) => {
    t.objectStore("rows").clear();
    t.objectStore("kv").put(EMPTY_STATE, "sync_state");
    t.objectStore("kv").delete("me");
  });
}

/**
 * Another account (or a guest) in this browser: forget the previous owner's
 * rows and unsent writes. Returns true when the data was cleared.
 */
export async function switchOwner(owner: string): Promise<boolean> {
  const previous = await kvGet<string>("owner");
  if (previous === owner) return false;
  if (previous !== null) {
    await resetData();
    await tx(["outbox"], "readwrite", (t) => t.objectStore("outbox").clear());
  }
  await kvSet("owner", owner);
  return previous !== null;
}

/** Size of the synced rows in this browser, in bytes (Settings → Offline data). */
export async function localDataBytes(): Promise<number> {
  const rows = (await tx(["rows"], "readonly", (t) =>
    done(t.objectStore("rows").getAll()),
  )) as StoredRow[];
  return rows.reduce((n, r) => n + JSON.stringify(r.data).length, 0);
}
