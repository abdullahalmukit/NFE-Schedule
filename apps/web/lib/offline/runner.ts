/** The browser's one sync runner (outbox first, then pull), shared by every trigger. */
import { createSyncRunner, supabaseSyncRemote, type SyncClient } from "@nfe/core";
import { createClient } from "../supabase/client";
import { emitChange } from "./events";
import { idbStore } from "./store";

// The typed client is generic per table; the sync needs only rpc / from (see SyncClient).
const remote = supabaseSyncRemote(createClient() as unknown as SyncClient);

// "me" (the own profile) is replaced on every successful pull.
export const runSync = createSyncRunner(idbStore, remote, (outcome) =>
  emitChange(outcome.ok ? [...outcome.changed, "me"] : outcome.changed),
);
